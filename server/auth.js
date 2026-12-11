import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import multer from "multer";
import rateLimit from "express-rate-limit";
import { appOrigin, appUrl, isProduction, mailIsConfigured, sendAccountEmail } from "./mailer.js";
import { database } from "./database.js";
import { notifyCompanyFollowers } from "./notifications.js";
import {
  createRecoveryCodes,
  createToken,
  expiresAtFromNow,
  hashPassword,
  hashToken,
  isAdult,
  normalizeRecoveryCode,
  passwordError,
  verifyPassword,
} from "./security.js";

const authRouter = express.Router();
const authDirectory = path.dirname(fileURLToPath(import.meta.url));
const uploadDirectory = path.resolve(authDirectory, "../public/uploads");
fs.mkdirSync(uploadDirectory, { recursive: true });
const upload = multer({
  storage: multer.diskStorage({
    destination: (_request, _file, callback) => callback(null, uploadDirectory),
    filename: (request, file, callback) => {
      const extension = path.extname(file.originalname).toLowerCase();
      callback(null, `${request.auth?.user?.id || "profile"}-${crypto.randomUUID()}${extension}`);
    },
  }),
  limits: { fileSize: 3 * 1024 * 1024 },
  fileFilter: (_request, file, callback) => {
    callback(null, ["image/jpeg", "image/png", "image/webp"].includes(file.mimetype));
  },
});
const SESSION_COOKIE = "tapsia_session";
const CSRF_COOKIE = "tapsia_csrf";
const SESSION_TTL = 7 * 24 * 60 * 60 * 1000;
const VERIFY_TTL = 24 * 60 * 60 * 1000;
const RESET_TTL = 30 * 60 * 1000;
const GENERIC_RECOVERY_MESSAGE = "Si le compte existe, les instructions de récupération seront envoyées à son adresse e-mail.";
const REGISTRATION_MESSAGE = "Si l'adresse peut être utilisée, un message de vérification va être envoyé.";

function rateLimiter(limit, windowMs) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Trop de tentatives. Réessayez plus tard." },
  });
}

const loginLimiter = rateLimiter(8, 15 * 60 * 1000);
const registrationLimiter = rateLimiter(5, 60 * 60 * 1000);
const recoveryLimiter = rateLimiter(5, 60 * 60 * 1000);

function readCookie(request, name) {
  const cookieHeader = request.headers.cookie;
  if (!cookieHeader) return "";
  const prefix = `${name}=`;
  const cookie = cookieHeader.split(";").map((part) => part.trim()).find((part) => part.startsWith(prefix));
  return cookie ? decodeURIComponent(cookie.slice(prefix.length)) : "";
}

function setAuthCookies(response, sessionToken, csrfToken) {
  const options = {
    secure: isProduction,
    sameSite: "strict",
    path: "/",
  };
  response.cookie(SESSION_COOKIE, sessionToken, { ...options, httpOnly: true, maxAge: SESSION_TTL });
  response.cookie(CSRF_COOKIE, csrfToken, { ...options, httpOnly: false, maxAge: SESSION_TTL });
}

function clearAuthCookies(response) {
  const options = { secure: isProduction, sameSite: "strict", path: "/" };
  response.clearCookie(SESSION_COOKIE, { ...options, httpOnly: true });
  response.clearCookie(CSRF_COOKIE, { ...options, httpOnly: false });
}

function createSession(userId, response) {
  const sessionToken = createToken();
  const csrfToken = createToken(24);
  const now = new Date().toISOString();
  database.prepare(`
    INSERT INTO auth_sessions (token_hash, csrf_hash, user_id, expires_at, created_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(hashToken(sessionToken), hashToken(csrfToken), userId, expiresAtFromNow(SESSION_TTL), now);
  setAuthCookies(response, sessionToken, csrfToken);
  return csrfToken;
}

function publicUser(user) {
  return {
    id: user.id,
    email: user.email,
    emailVerified: Boolean(user.email_verified_at),
    fullName: user.full_name,
    phone: user.phone,
    role: user.is_admin ? "admin" : user.role,
    ageConfirmed: Boolean(user.adult_confirmed_at),
    city: user.city,
    headline: user.headline,
    companyName: user.company_name,
    companyVerificationStatus: user.company_verification_status || "pending",
    companyVerificationNote: user.company_verification_note || "",
    bio: user.bio,
    photoPath: user.photo_path || "",
    skills: user.skills || "",
    theme: user.theme || "light",
    privacyProfile: Boolean(user.privacy_profile),
    notificationsEnabled: Boolean(user.notifications_enabled),
    createdAt: user.created_at,
  };
}

export async function initializeAdminAccount() {
  const email = cleanText(process.env.ADMIN_EMAIL, 254).toLowerCase();
  const password = process.env.ADMIN_PASSWORD || "";
  if (!email && !password) {
    if (isProduction) throw new Error("ADMIN_EMAIL et ADMIN_PASSWORD doivent être configurés en production.");
    console.warn("Compte administrateur non initialisé : configurez ADMIN_EMAIL et ADMIN_PASSWORD.");
    return false;
  }
  if (!email || !password) throw new Error("ADMIN_EMAIL et ADMIN_PASSWORD doivent être configurés ensemble.");
  if (!isValidEmail(email)) throw new Error("ADMIN_EMAIL doit contenir une adresse e-mail valide.");
  const validationError = passwordError(password);
  if (validationError) throw new Error(`ADMIN_PASSWORD invalide : ${validationError}`);

  const existingUser = database.prepare("SELECT id, is_admin FROM users WHERE email = ?").get(email);
  if (existingUser) {
    if (!existingUser.is_admin) {
      throw new Error("ADMIN_EMAIL appartient déjà à un compte non administrateur. Choisissez une adresse dédiée.");
    }
    return false;
  }

  const now = new Date().toISOString();
  const passwordHash = await hashPassword(password);
  database.prepare(`
    INSERT INTO users (id, email, password_hash, full_name, role, adult_confirmed_at, email_verified_at, is_admin, created_at, updated_at)
    VALUES (?, ?, ?, ?, 'candidate', ?, ?, 1, ?, ?)
  `).run(crypto.randomUUID(), email, passwordHash, "Administrateur SiaSia", now, now, now, now);
  console.log("Compte administrateur initialisé.");
  return true;
}

function isValidEmail(email) {
  return typeof email === "string" && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidPhone(phone) {
  return !phone || (phone.length <= 25 && /^\+?[0-9\s()-]{7,25}$/.test(phone));
}

function cleanText(value, maxLength) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function emailConfigurationError(response) {
  if (isProduction && (!mailIsConfigured || !process.env.APP_URL || !appOrigin)) {
    response.status(503).json({ error: "Le service sécurisé d'e-mail n'est pas configuré. Contactez l'administrateur." });
    return true;
  }
  return false;
}

function issueEmailToken(userId, purpose, lifetime) {
  const token = createToken();
  const now = new Date().toISOString();
  database.prepare("DELETE FROM email_tokens WHERE user_id = ? AND purpose = ?").run(userId, purpose);
  database.prepare(`
    INSERT INTO email_tokens (token_hash, user_id, purpose, expires_at, created_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(hashToken(token), userId, purpose, expiresAtFromNow(lifetime), now);
  return token;
}

async function deliverOrReturnDevelopmentLink({ email, token, purpose }) {
  const path = purpose === "verify" ? "/verifier-email" : "/reinitialiser";
  const url = `${appUrl}${path}?token=${encodeURIComponent(token)}`;
  if (!mailIsConfigured) {
    return isProduction ? "" : url;
  }
  const subject = purpose === "verify" ? "Confirmez votre adresse e-mail SiaSia" : "Réinitialisez votre mot de passe SiaSia";
  const action = purpose === "verify" ? "confirmer votre adresse e-mail" : "choisir un nouveau mot de passe";
  const expiration = purpose === "verify" ? "24 heures" : "30 minutes";
  await sendAccountEmail({
    to: email,
    subject,
    text: `Bonjour,\n\nPour ${action}, ouvrez ce lien :\n${url}\n\nCe lien expire dans ${expiration}. S'il ne s'agit pas de votre demande, ignorez ce message.`,
  });
  return "";
}

function codesForUser(userId, codes) {
  const insertCode = database.prepare("INSERT INTO recovery_codes (code_hash, user_id, created_at) VALUES (?, ?, ?)");
  const now = new Date().toISOString();
  for (const code of codes) {
    insertCode.run(hashToken(normalizeRecoveryCode(code)), userId, now);
  }
}

export function enforceSameOrigin(request, response, next) {
  if (["GET", "HEAD", "OPTIONS"].includes(request.method)) return next();
  const originHeader = request.get("origin");
  if (!originHeader) {
    return response.status(403).json({ error: "Origine de la requête non autorisée." });
  }

  let allowedOrigins;
  if (appOrigin) {
    allowedOrigins = [appOrigin];
  } else if (isProduction) {
    const protocol = request.secure ? "https" : "http";
    allowedOrigins = [`${protocol}://${request.get("host")}`];
  } else {
    allowedOrigins = ["http://127.0.0.1:5173", "http://localhost:5173"];
  }

  if (!allowedOrigins.includes(originHeader)) {
    return response.status(403).json({ error: "Origine de la requête non autorisée." });
  }
  return next();
}

export function sessionMiddleware(request, response, next) {
  const sessionToken = readCookie(request, SESSION_COOKIE);
  const csrfCookie = readCookie(request, CSRF_COOKIE);
  if (!sessionToken) {
    request.auth = null;
    return next();
  }

  const session = database.prepare(`
    SELECT s.token_hash, s.csrf_hash, s.user_id, s.expires_at, u.*
    FROM auth_sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ?
  `).get(hashToken(sessionToken));
  if (!session || session.expires_at <= new Date().toISOString() || !session.email_verified_at) {
    if (session) database.prepare("DELETE FROM auth_sessions WHERE token_hash = ?").run(session.token_hash);
    clearAuthCookies(response);
    request.auth = null;
    return next();
  }

  request.auth = {
    user: publicUser(session),
    sessionTokenHash: session.token_hash,
    csrfHash: session.csrf_hash,
    csrfToken: csrfCookie && hashToken(csrfCookie) === session.csrf_hash ? csrfCookie : "",
  };
  return next();
}

export function requireAuth(request, response, next) {
  if (!request.auth) return response.status(401).json({ error: "Connectez-vous pour continuer." });
  return next();
}

export function requireRole(role) {
  return (request, response, next) => {
    if (!request.auth) return response.status(401).json({ error: "Connectez-vous pour continuer." });
    if (request.auth.user.role !== role) return response.status(403).json({ error: "Cette action n'est pas autorisée pour ce profil." });
    return next();
  };
}

export function requireCsrf(request, response, next) {
  if (!request.auth) return response.status(401).json({ error: "Connectez-vous pour continuer." });
  const supplied = request.get("x-csrf-token");
  if (!supplied || hashToken(supplied) !== request.auth.csrfHash) {
    return response.status(403).json({ error: "Jeton de sécurité absent ou invalide. Rechargez la page." });
  }
  return next();
}

authRouter.get("/session", (request, response) => {
  response.json({
    user: request.auth?.user || null,
    csrfToken: request.auth?.csrfToken || null,
  });
});

authRouter.post("/register", registrationLimiter, async (request, response) => {
  if (emailConfigurationError(response)) return;
  const body = request.body || {};
  const fullName = cleanText(body.fullName, 100);
  const email = cleanText(body.email, 254).toLowerCase();
  const phone = cleanText(body.phone, 25);
  const role = body.role;
  const companyName = cleanText(body.companyName, 120);
  const birthDate = body.birthDate;
  const newPasswordError = passwordError(body.password);

  if (!fullName || !isValidEmail(email) || !isValidPhone(phone)) {
    return response.status(400).json({ error: "Nom, e-mail valide et numéro de téléphone valide sont requis." });
  }
  if (!["candidate", "employer"].includes(role)) {
    return response.status(400).json({ error: "Choisissez un type de compte valide." });
  }
  if (role === "employer" && !companyName) {
    return response.status(400).json({ error: "Le nom de l'entreprise est requis pour un compte recruteur." });
  }
  if (!isAdult(birthDate) || body.adultConfirmed !== true) {
    return response.status(403).json({ error: "SiaSia est réservé aux personnes âgées d'au moins 18 ans." });
  }
  if (body.termsAccepted !== true) {
    return response.status(400).json({ error: "Vous devez accepter les règles d'utilisation de SiaSia." });
  }
  if (newPasswordError) return response.status(400).json({ error: newPasswordError });

  const existing = database.prepare("SELECT id FROM users WHERE email = ?").get(email);
  if (existing) return response.status(202).json({ message: REGISTRATION_MESSAGE });

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const passwordHash = await hashPassword(body.password);
  const verificationToken = createToken();
  const recoveryCodes = createRecoveryCodes();
  database.exec("BEGIN IMMEDIATE");
  try {
    database.prepare(`
      INSERT INTO users (id, email, password_hash, full_name, phone, role, adult_confirmed_at, company_name, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, email, passwordHash, fullName, phone, role, now, companyName, now, now);
    database.prepare(`
      INSERT INTO email_tokens (token_hash, user_id, purpose, expires_at, created_at)
      VALUES (?, ?, 'verify', ?, ?)
    `).run(hashToken(verificationToken), id, expiresAtFromNow(VERIFY_TTL), now);
    codesForUser(id, recoveryCodes);
    database.exec("COMMIT");
  } catch (error) {
    database.exec("ROLLBACK");
    if (String(error.message).includes("UNIQUE constraint failed: users.email")) {
      return response.status(202).json({ message: REGISTRATION_MESSAGE });
    }
    throw error;
  }

  let devVerificationUrl = "";
  try {
    devVerificationUrl = await deliverOrReturnDevelopmentLink({ email, token: verificationToken, purpose: "verify" });
  } catch {
    return response.status(503).json({ error: "Le compte est créé, mais l'e-mail de vérification n'a pas pu être envoyé. Réessayez plus tard." });
  }

  return response.status(201).json({
    message: "Compte créé. Confirmez votre adresse e-mail avant de vous connecter.",
    recoveryCodes,
    devVerificationUrl: devVerificationUrl || undefined,
  });
});

authRouter.post("/login", loginLimiter, async (request, response) => {
  const email = cleanText(request.body?.email, 254).toLowerCase();
  const password = typeof request.body?.password === "string" ? request.body.password : "";
  if (!isValidEmail(email) || !password || password.length > 128) {
    return response.status(400).json({ error: "Adresse e-mail ou mot de passe invalide." });
  }
  const user = database.prepare("SELECT * FROM users WHERE email = ?").get(email);
  if (!user || !(await verifyPassword(password, user.password_hash))) {
    return response.status(401).json({ error: "Adresse e-mail ou mot de passe incorrect." });
  }
  if (!user.email_verified_at) {
    return response.status(403).json({ error: "Confirmez votre adresse e-mail avant de vous connecter. Vous pouvez demander un nouvel e-mail de vérification." });
  }
  const csrfToken = createSession(user.id, response);
  return response.json({ user: publicUser(user), csrfToken });
});

authRouter.post("/verify-email", async (request, response) => {
  const token = cleanText(request.body?.token, 200);
  if (!token) return response.status(400).json({ error: "Lien de vérification invalide ou expiré." });
  const emailToken = database.prepare(`
    SELECT token_hash, user_id FROM email_tokens
    WHERE token_hash = ? AND purpose = 'verify' AND expires_at > ?
  `).get(hashToken(token), new Date().toISOString());
  if (!emailToken) return response.status(400).json({ error: "Lien de vérification invalide ou expiré." });

  const now = new Date().toISOString();
  database.exec("BEGIN IMMEDIATE");
  try {
    database.prepare("UPDATE users SET email_verified_at = ?, updated_at = ? WHERE id = ?").run(now, now, emailToken.user_id);
    database.prepare("DELETE FROM email_tokens WHERE token_hash = ?").run(emailToken.token_hash);
    database.exec("COMMIT");
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
  const user = database.prepare("SELECT * FROM users WHERE id = ?").get(emailToken.user_id);
  const csrfToken = createSession(user.id, response);
  return response.json({ message: "Adresse e-mail confirmée.", user: publicUser(user), csrfToken });
});

authRouter.post("/resend-verification", recoveryLimiter, async (request, response) => {
  if (emailConfigurationError(response)) return;
  const email = cleanText(request.body?.email, 254).toLowerCase();
  const user = isValidEmail(email)
    ? database.prepare("SELECT id, email, email_verified_at FROM users WHERE email = ?").get(email)
    : null;
  if (!user || user.email_verified_at) return response.json({ message: REGISTRATION_MESSAGE });

  const token = issueEmailToken(user.id, "verify", VERIFY_TTL);
  try {
    const devVerificationUrl = await deliverOrReturnDevelopmentLink({ email: user.email, token, purpose: "verify" });
    return response.json({
      message: REGISTRATION_MESSAGE,
      devVerificationUrl: devVerificationUrl || undefined,
    });
  } catch {
    return response.status(503).json({ error: "L'e-mail de vérification n'a pas pu être envoyé. Réessayez plus tard." });
  }
});

authRouter.post("/forgot-password", recoveryLimiter, async (request, response) => {
  if (emailConfigurationError(response)) return;
  const email = cleanText(request.body?.email, 254).toLowerCase();
  const user = isValidEmail(email)
    ? database.prepare("SELECT id, email, email_verified_at FROM users WHERE email = ?").get(email)
    : null;
  if (!user || !user.email_verified_at) return response.json({ message: GENERIC_RECOVERY_MESSAGE });

  const token = issueEmailToken(user.id, "reset", RESET_TTL);
  try {
    const devResetUrl = await deliverOrReturnDevelopmentLink({ email: user.email, token, purpose: "reset" });
    return response.json({
      message: GENERIC_RECOVERY_MESSAGE,
      devResetUrl: devResetUrl || undefined,
    });
  } catch {
    return response.status(503).json({ error: "L'e-mail de récupération n'a pas pu être envoyé. Réessayez plus tard." });
  }
});

authRouter.post("/reset-password", async (request, response) => {
  const token = cleanText(request.body?.token, 200);
  const password = request.body?.password;
  const validationError = passwordError(password);
  if (!token) return response.status(400).json({ error: "Lien de récupération invalide ou expiré." });
  if (validationError) return response.status(400).json({ error: validationError });

  const emailToken = database.prepare(`
    SELECT token_hash, user_id FROM email_tokens
    WHERE token_hash = ? AND purpose = 'reset' AND expires_at > ?
  `).get(hashToken(token), new Date().toISOString());
  if (!emailToken) return response.status(400).json({ error: "Lien de récupération invalide ou expiré." });

  const newHash = await hashPassword(password);
  database.exec("BEGIN IMMEDIATE");
  try {
    database.prepare("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?").run(newHash, new Date().toISOString(), emailToken.user_id);
    database.prepare("DELETE FROM email_tokens WHERE user_id = ?").run(emailToken.user_id);
    database.prepare("DELETE FROM auth_sessions WHERE user_id = ?").run(emailToken.user_id);
    database.exec("COMMIT");
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
  clearAuthCookies(response);
  return response.json({ message: "Mot de passe modifié. Vous pouvez vous connecter avec votre nouveau mot de passe." });
});

authRouter.post("/recover-with-code", recoveryLimiter, async (request, response) => {
  const email = cleanText(request.body?.email, 254).toLowerCase();
  const code = normalizeRecoveryCode(cleanText(request.body?.code, 40));
  const password = request.body?.password;
  const validationError = passwordError(password);
  if (!isValidEmail(email) || code.length < 16 || validationError) {
    return response.status(400).json({ error: validationError || GENERIC_RECOVERY_MESSAGE });
  }
  const user = database.prepare("SELECT id FROM users WHERE email = ? AND email_verified_at IS NOT NULL").get(email);
  const recoveryCode = user
    ? database.prepare("SELECT code_hash FROM recovery_codes WHERE user_id = ? AND code_hash = ? AND used_at IS NULL").get(user.id, hashToken(code))
    : null;
  if (!user || !recoveryCode) {
    return response.status(400).json({ error: "Adresse e-mail ou code de secours invalide." });
  }

  const newHash = await hashPassword(password);
  database.exec("BEGIN IMMEDIATE");
  try {
    database.prepare("UPDATE recovery_codes SET used_at = ? WHERE code_hash = ? AND used_at IS NULL").run(new Date().toISOString(), recoveryCode.code_hash);
    database.prepare("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?").run(newHash, new Date().toISOString(), user.id);
    database.prepare("DELETE FROM email_tokens WHERE user_id = ?").run(user.id);
    database.prepare("DELETE FROM auth_sessions WHERE user_id = ?").run(user.id);
    database.exec("COMMIT");
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
  clearAuthCookies(response);
  return response.json({ message: "Code de secours utilisé. Connectez-vous avec votre nouveau mot de passe." });
});

authRouter.post("/logout", requireAuth, requireCsrf, (request, response) => {
  database.prepare("DELETE FROM auth_sessions WHERE token_hash = ?").run(request.auth.sessionTokenHash);
  clearAuthCookies(response);
  return response.json({ user: null });
});

authRouter.patch("/profile", requireAuth, requireCsrf, (request, response) => {
  const body = request.body || {};
  const fullName = cleanText(body.fullName, 100);
  const phone = cleanText(body.phone, 25);
  const city = cleanText(body.city, 80);
  const headline = cleanText(body.headline, 120);
  const companyName = cleanText(body.companyName, 120);
  const bio = cleanText(body.bio, 700);
  const skills = cleanText(body.skills, 500);
  const theme = ["light", "dark", "contrast"].includes(body.theme) ? body.theme : "light";
  const privacyProfile = body.privacyProfile !== false;
  const notificationsEnabled = body.notificationsEnabled !== false;
  if (!fullName || !isValidPhone(phone)) {
    return response.status(400).json({ error: "Nom complet ou numéro de téléphone invalide." });
  }
  if (request.auth.user.role === "employer" && !companyName) {
    return response.status(400).json({ error: "Le nom de l'entreprise est requis pour ce profil." });
  }
  database.prepare(`
    UPDATE users
    SET full_name = ?, phone = ?, city = ?, headline = ?, company_name = ?, bio = ?, skills = ?, theme = ?, privacy_profile = ?, notifications_enabled = ?, updated_at = ?
    WHERE id = ?
  `).run(fullName, phone, city, headline, companyName, bio, skills, theme, privacyProfile ? 1 : 0, notificationsEnabled ? 1 : 0, new Date().toISOString(), request.auth.user.id);
  const user = database.prepare("SELECT * FROM users WHERE id = ?").get(request.auth.user.id);
  return response.json({ user: publicUser(user) });
});

authRouter.post("/profile/photo", requireAuth, requireCsrf, upload.single("photo"), (request, response) => {
  if (!request.file) return response.status(400).json({ error: "Ajoutez une image JPG, PNG ou WebP de 3 Mo maximum." });
  const signature = fs.readFileSync(request.file.path);
  const jpeg = signature.length >= 3 && signature[0] === 0xff && signature[1] === 0xd8 && signature[2] === 0xff;
  const png = signature.length >= 8 && signature.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  const webp = signature.length >= 12 && signature.subarray(0, 4).toString("ascii") === "RIFF" && signature.subarray(8, 12).toString("ascii") === "WEBP";
  if (!jpeg && !png && !webp) {
    fs.unlinkSync(request.file.path);
    return response.status(400).json({ error: "Le fichier ne contient pas une image valide." });
  }
  const oldUser = database.prepare("SELECT photo_path FROM users WHERE id = ?").get(request.auth.user.id);
  if (oldUser.photo_path) {
    const oldPath = path.resolve(authDirectory, "../public", oldUser.photo_path.replace(/^\/+/, ""));
    if (oldPath.startsWith(path.resolve(uploadDirectory)) && fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
  }
  const photoPath = `/uploads/${request.file.filename}`;
  database.prepare("UPDATE users SET photo_path = ?, updated_at = ? WHERE id = ?")
    .run(photoPath, new Date().toISOString(), request.auth.user.id);
  const user = database.prepare("SELECT * FROM users WHERE id = ?").get(request.auth.user.id);
  return response.json({ user: publicUser(user) });
});

authRouter.post("/change-password", requireAuth, requireCsrf, async (request, response) => {
  const currentPassword = typeof request.body?.currentPassword === "string" ? request.body.currentPassword : "";
  const newPassword = request.body?.newPassword;
  const validationError = passwordError(newPassword);
  if (!currentPassword || validationError) {
    return response.status(400).json({ error: validationError || "Saisissez votre mot de passe actuel." });
  }
  const user = database.prepare("SELECT password_hash FROM users WHERE id = ?").get(request.auth.user.id);
  if (!(await verifyPassword(currentPassword, user.password_hash))) {
    return response.status(403).json({ error: "Le mot de passe actuel est incorrect." });
  }
  const passwordHash = await hashPassword(newPassword);
  database.prepare("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?").run(passwordHash, new Date().toISOString(), request.auth.user.id);
  database.prepare("DELETE FROM auth_sessions WHERE user_id = ?").run(request.auth.user.id);
  const csrfToken = createSession(request.auth.user.id, response);
  const updatedUser = database.prepare("SELECT * FROM users WHERE id = ?").get(request.auth.user.id);
  return response.json({ message: "Mot de passe modifié. Les autres sessions ont été fermées.", user: publicUser(updatedUser), csrfToken });
});

authRouter.delete("/account", requireAuth, requireCsrf, async (request, response) => {
  if (request.auth.user.role === "admin") {
    return response.status(403).json({ error: "Le compte administrateur ne peut pas être supprimé depuis l'application." });
  }
  const password = typeof request.body?.password === "string" ? request.body.password : "";
  const user = database.prepare("SELECT password_hash, photo_path FROM users WHERE id = ?").get(request.auth.user.id);
  if (!password || !(await verifyPassword(password, user.password_hash))) {
    return response.status(403).json({ error: "Mot de passe incorrect." });
  }
  if (user.photo_path) {
    const photoPath = path.resolve(authDirectory, "../public", user.photo_path.replace(/^\/+/, ""));
    if (photoPath.startsWith(path.resolve(uploadDirectory)) && fs.existsSync(photoPath)) fs.unlinkSync(photoPath);
  }
  database.prepare("DELETE FROM users WHERE id = ?").run(request.auth.user.id);
  clearAuthCookies(response);
  return response.json({ message: "Votre compte SiaSia a été supprimé.", user: null });
});

authRouter.post("/recovery-codes", requireAuth, requireCsrf, async (request, response) => {
  const password = typeof request.body?.password === "string" ? request.body.password : "";
  const user = database.prepare("SELECT password_hash FROM users WHERE id = ?").get(request.auth.user.id);
  if (!password || !(await verifyPassword(password, user.password_hash))) {
    return response.status(403).json({ error: "Le mot de passe est incorrect." });
  }
  const recoveryCodes = createRecoveryCodes();
  database.exec("BEGIN IMMEDIATE");
  try {
    database.prepare("DELETE FROM recovery_codes WHERE user_id = ?").run(request.auth.user.id);
    codesForUser(request.auth.user.id, recoveryCodes);
    database.exec("COMMIT");
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
  return response.json({ recoveryCodes });
});

authRouter.get("/candidate/applications", requireAuth, requireRole("candidate"), (request, response) => {
  const applications = database.prepare(`
    SELECT a.id, a.job_id AS jobId, j.title AS jobTitle, j.company AS company,
      j.location, j.category, j.type, a.status, a.recruiter_message AS recruiterMessage,
      a.submitted_at AS submittedAt
    FROM applications a
    JOIN jobs j ON j.id = a.job_id
    WHERE a.candidate_id = ?
    ORDER BY a.submitted_at DESC
  `).all(request.auth.user.id);
  return response.json(applications);
});

authRouter.get("/subscriptions", requireAuth, (request, response) => {
  const subscriptions = database.prepare(`
    SELECT company_name AS companyName, created_at AS createdAt
    FROM company_subscriptions WHERE user_id = ? ORDER BY company_name
  `).all(request.auth.user.id);
  return response.json(subscriptions);
});

authRouter.post("/subscriptions", requireAuth, requireCsrf, (request, response) => {
  const companyName = cleanText(request.body?.companyName, 120);
  if (!companyName) return response.status(400).json({ error: "Indiquez une entreprise." });
  const existing = database.prepare("SELECT 1 FROM company_subscriptions WHERE user_id = ? AND company_name = ?")
    .get(request.auth.user.id, companyName);
  if (existing) return response.status(409).json({ error: "Vous êtes déjà abonné à cette entreprise." });
  database.prepare("INSERT INTO company_subscriptions (user_id, company_name, created_at) VALUES (?, ?, ?)")
    .run(request.auth.user.id, companyName, new Date().toISOString());
  return response.status(201).json({ companyName });
});

authRouter.delete("/subscriptions/:companyName", requireAuth, requireCsrf, (request, response) => {
  database.prepare("DELETE FROM company_subscriptions WHERE user_id = ? AND company_name = ?")
    .run(request.auth.user.id, decodeURIComponent(request.params.companyName));
  return response.json({ message: "Abonnement supprimé." });
});

authRouter.get("/company/notes", requireAuth, requireRole("employer"), (request, response) => {
  const notes = database.prepare(`
    SELECT id, title, content, created_at AS createdAt
    FROM company_notes WHERE owner_id = ? ORDER BY created_at DESC
  `).all(request.auth.user.id);
  return response.json(notes);
});

authRouter.post("/company/notes", requireAuth, requireCsrf, requireRole("employer"), (request, response) => {
  if (request.auth.user.companyVerificationStatus !== "verified") {
    return response.status(403).json({ error: "La publication d'actualités est réservée aux entreprises vérifiées." });
  }
  const title = cleanText(request.body?.title, 120);
  const content = cleanText(request.body?.content, 1500);
  if (!title || content.length < 10) return response.status(400).json({ error: "Ajoutez un titre et une note d'au moins 10 caractères." });
  const note = { id: crypto.randomUUID(), title, content, createdAt: new Date().toISOString() };
  database.exec("BEGIN IMMEDIATE");
  try {
    database.prepare("INSERT INTO company_notes (id, owner_id, title, content, created_at) VALUES (?, ?, ?, ?, ?)")
      .run(note.id, request.auth.user.id, title, content, note.createdAt);
    notifyCompanyFollowers({
      companyName: request.auth.user.companyName,
      type: "company_note",
      title: "Nouvelle actualité d'entreprise",
      message: `${request.auth.user.companyName} : ${title}`,
      href: "/notifications",
      sourceId: note.id,
    });
    database.exec("COMMIT");
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
  return response.status(201).json(note);
});

authRouter.patch("/recruiter/applications/:applicationId/status", requireAuth, requireCsrf, requireRole("employer"), async (request, response) => {
  const status = cleanText(request.body?.status, 40);
  const submittedMessage = cleanText(request.body?.message, 1200);
  const recruiterMessage = status === "Retenue" && !submittedMessage
    ? "Votre dossier a été accepté. L'entreprise vous contactera pour la suite du recrutement."
    : submittedMessage;
  if (!["Reçue", "En étude", "Entretien", "Retenue", "Refusée"].includes(status)) {
    return response.status(400).json({ error: "Statut de candidature invalide." });
  }
  const application = database.prepare(`
    SELECT a.id, a.status AS previousStatus, u.email AS candidateEmail, u.full_name AS candidateName, j.title AS jobTitle
    FROM applications a
    JOIN jobs j ON j.id = a.job_id
    JOIN users u ON u.id = a.candidate_id
    WHERE a.id = ? AND j.owner_id = ?
  `).get(request.params.applicationId, request.auth.user.id);
  if (!application) return response.status(404).json({ error: "Candidature introuvable." });
  database.prepare("UPDATE applications SET status = ?, recruiter_message = ? WHERE id = ?")
    .run(status, recruiterMessage, application.id);
  let emailSent = null;
  let emailNotice = "";
  if (status === "Retenue" && application.previousStatus !== "Retenue") {
    if (mailIsConfigured) {
      try {
        await sendAccountEmail({
          to: application.candidateEmail,
          subject: `Bonne nouvelle — candidature retenue : ${application.jobTitle}`,
          text: `Bonjour ${application.candidateName},\n\nVotre candidature pour « ${application.jobTitle} » a été retenue.\n\nMessage de l'entreprise : ${recruiterMessage || "Votre dossier a été accepté. L'entreprise vous contactera."}\n\nL'équipe SiaSia`,
        });
        emailSent = true;
      } catch (error) {
        console.error("Impossible d'envoyer le message de recrutement :", error);
        emailSent = false;
        emailNotice = "Le statut et le message sont enregistrés dans le suivi du candidat, mais l'e-mail n'a pas pu être envoyé.";
      }
    } else {
      emailSent = false;
      emailNotice = "Le statut et le message sont enregistrés dans le suivi du candidat. Le serveur e-mail n'est pas configuré.";
    }
  }
  return response.json({ status, recruiterMessage, emailSent, emailNotice });
});

authRouter.get("/recruiter/applications", requireAuth, (request, response) => {
  if (request.auth.user.role !== "employer") {
    return response.status(403).json({ error: "Cette page est réservée aux recruteurs." });
  }
  const applications = database.prepare(`
    SELECT a.id, a.job_id AS jobId, j.title AS jobTitle, a.message, a.submitted_at AS submittedAt,
      u.full_name AS candidateName, u.email AS candidateEmail, u.phone AS candidatePhone,
      u.city AS candidateCity, u.headline AS candidateHeadline, u.skills AS candidateSkills,
      u.bio AS candidateBio, u.photo_path AS candidatePhoto, a.status,
      a.recruiter_message AS recruiterMessage
    FROM applications a
    JOIN jobs j ON j.id = a.job_id
    JOIN users u ON u.id = a.candidate_id
    WHERE j.owner_id = ?
    ORDER BY a.submitted_at DESC
  `).all(request.auth.user.id);
  const normalized = (value) => (value || "").toLocaleLowerCase("fr").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const scored = applications.map((application) => {
    const offerText = normalized(`${application.jobTitle} ${application.candidateHeadline} ${application.candidateSkills}`);
    const skillTerms = normalized(application.candidateSkills).split(/[,;|\n]/).map((item) => item.trim()).filter(Boolean);
    const score = skillTerms.reduce((total, skill) => total + (application.jobTitle && offerText.includes(skill) ? 18 : 0), 0)
      + (application.candidateHeadline ? 12 : 0)
      + (application.candidateSkills ? 15 : 0)
      + (application.candidateBio ? 8 : 0)
      + (application.candidatePhone ? 5 : 0);
    return { ...application, matchScore: Math.min(100, score) };
  }).sort((left, right) => right.matchScore - left.matchScore || right.submittedAt.localeCompare(left.submittedAt));
  return response.json(scored);
});

authRouter.get("/recruiter/jobs", requireAuth, requireRole("employer"), (request, response) => {
  const jobs = database.prepare(`
    SELECT id, title, moderation_status AS status, moderation_note AS note,
      created_at AS createdAt
    FROM jobs
    WHERE owner_id = ?
    ORDER BY created_at DESC
  `).all(request.auth.user.id);
  return response.json(jobs);
});

export default authRouter;

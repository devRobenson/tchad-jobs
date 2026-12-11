import crypto from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(crypto.scrypt);
const SCRYPT_COST = 32768;
const SCRYPT_BLOCK_SIZE = 8;
const SCRYPT_PARALLELIZATION = 1;
const KEY_LENGTH = 64;

export function hashToken(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export function createToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString("base64url");
}

export async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const derivedKey = await scrypt(password, salt, KEY_LENGTH, {
    N: SCRYPT_COST,
    r: SCRYPT_BLOCK_SIZE,
    p: SCRYPT_PARALLELIZATION,
    maxmem: 64 * 1024 * 1024,
  });
  return `scrypt$${SCRYPT_COST}$${salt.toString("hex")}$${derivedKey.toString("hex")}`;
}

export async function verifyPassword(password, storedHash) {
  const [algorithm, cost, saltHex, keyHex] = storedHash.split("$");
  if (algorithm !== "scrypt" || Number(cost) !== SCRYPT_COST || !saltHex || !keyHex) return false;
  const salt = Buffer.from(saltHex, "hex");
  const expected = Buffer.from(keyHex, "hex");
  const actual = await scrypt(password, salt, expected.length, {
    N: SCRYPT_COST,
    r: SCRYPT_BLOCK_SIZE,
    p: SCRYPT_PARALLELIZATION,
    maxmem: 64 * 1024 * 1024,
  });
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

export function normalizeRecoveryCode(code) {
  return code.replace(/[^a-z0-9]/gi, "").toUpperCase();
}

export function createRecoveryCodes(count = 10) {
  return Array.from({ length: count }, () => {
    const raw = crypto.randomBytes(9).toString("hex").toUpperCase();
    return `${raw.slice(0, 6)}-${raw.slice(6, 12)}-${raw.slice(12)}`;
  });
}

export function passwordError(password) {
  if (typeof password !== "string" || password.length < 12 || password.length > 128) {
    return "Le mot de passe doit contenir entre 12 et 128 caractères.";
  }
  const groups = [
    /[a-z]/.test(password),
    /[A-Z]/.test(password),
    /\d/.test(password),
    /[^a-zA-Z0-9]/.test(password),
  ].filter(Boolean).length;
  if (groups < 3) {
    return "Utilisez au moins trois types de caractères : minuscules, majuscules, chiffres et symboles.";
  }
  return "";
}

export function isAdult(birthDate, now = new Date()) {
  if (typeof birthDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return false;
  const parsedDate = new Date(`${birthDate}T00:00:00.000Z`);
  if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== birthDate) return false;
  const eighteenthBirthday = new Date(Date.UTC(now.getUTCFullYear() - 18, now.getUTCMonth(), now.getUTCDate()));
  return parsedDate <= eighteenthBirthday;
}

export function expiresAtFromNow(milliseconds) {
  return new Date(Date.now() + milliseconds).toISOString();
}

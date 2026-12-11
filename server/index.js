import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import crypto from "node:crypto";
import express from "express";
import helmet from "helmet";
import authRouter, {
  enforceSameOrigin,
  initializeAdminAccount,
  requireAuth,
  requireCsrf,
  requireRole,
  sessionMiddleware,
} from "./auth.js";
import adminRouter from "./admin.js";
import { database } from "./database.js";
import { isProduction } from "./mailer.js";
import { notifyCompanyFollowers } from "./notifications.js";
import { cleanText } from "./request-validation.js";

const app = express();
const port = Number(process.env.PORT) || 3001;
const directory = path.dirname(fileURLToPath(import.meta.url));
const clientDirectory = path.resolve(directory, "../dist");
const publicDirectory = path.resolve(directory, "../public");

app.disable("x-powered-by");
if (process.env.TRUST_PROXY === "1") app.set("trust proxy", 1);
app.use(helmet({
  contentSecurityPolicy: isProduction ? {
    directives: {
      defaultSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "blob:", "https:"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      connectSrc: ["'self'"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      frameAncestors: ["'none'"],
    },
  } : false,
  crossOriginEmbedderPolicy: false,
}));
app.use(express.json({ limit: "32kb" }));
app.use("/api", enforceSameOrigin, sessionMiddleware);
app.use("/uploads", express.static(path.join(publicDirectory, "uploads"), { maxAge: "1d", immutable: false }));
app.use("/siasia-home-background.webp", (_request, response, next) => {
  response.setHeader("Cache-Control", "public, max-age=86400");
  next();
});

function publicJob(row) {
  return {
    id: row.id,
    title: row.title,
    company: row.company,
    location: row.location,
    category: row.category,
    type: row.type,
    salary: row.salary,
    description: row.description,
    initials: row.initials,
    color: row.color,
    postedAt: row.posted_at,
    featured: Boolean(row.featured),
    deadline: row.deadline || "",
    createdAt: row.created_at,
    companyVerified: row.company_verification_status === "verified",
  };
}

app.get("/api/health", (_request, response) => {
  try {
    database.prepare("SELECT 1").get();
    response.json({ status: "ok", database: "ok" });
  } catch (error) {
    response.status(503).json({ status: "degraded", database: "unavailable" });
  }
});

app.get("/api/jobs", requireAuth, (request, response) => {
  const query = cleanText(request.query.q, 100).toLocaleLowerCase("fr");
  const location = cleanText(request.query.location, 80).toLocaleLowerCase("fr");
  const category = cleanText(request.query.category, 80).toLocaleLowerCase("fr");
  const jobs = database.prepare(`
    SELECT j.*, u.company_verification_status
    FROM jobs j
    JOIN users u ON u.id = j.owner_id
    WHERE j.moderation_status = 'published'
      AND (j.deadline = '' OR j.deadline >= date('now'))
      AND u.company_verification_status = 'verified'
    ORDER BY j.created_at DESC, j.title COLLATE NOCASE
  `).all();
  const filtered = jobs.filter((job) => {
    const searchable = `${job.title} ${job.company} ${job.description} ${job.category}`.toLocaleLowerCase("fr");
    return (
      (!query || searchable.includes(query)) &&
      (!location || job.location.toLocaleLowerCase("fr").includes(location)) &&
      (!category || job.category.toLocaleLowerCase("fr") === category)
    );
  });
  return response.json(filtered.map(publicJob));
});

app.get("/api/jobs/:jobId", requireAuth, (request, response) => {
  const job = database.prepare(`
    SELECT j.*, u.company_verification_status
    FROM jobs j
    JOIN users u ON u.id = j.owner_id
    WHERE j.id = ? AND j.moderation_status = 'published'
      AND (j.deadline = '' OR j.deadline >= date('now'))
      AND u.company_verification_status = 'verified'
  `).get(request.params.jobId);
  if (!job) return response.status(404).json({ error: "Cette offre n'est plus disponible." });
  return response.json(publicJob(job));
});

app.post("/api/jobs", requireAuth, requireCsrf, requireRole("employer"), (request, response) => {
  const body = request.body || {};
  const title = cleanText(body.title, 100);
  const location = cleanText(body.location, 80);
  const category = cleanText(body.category, 60);
  const type = cleanText(body.type, 30);
  const salary = cleanText(body.salary, 80);
  const description = cleanText(body.description, 1200);
  const deadline = cleanText(body.deadline, 10);
  if (deadline && (!/^\d{4}-\d{2}-\d{2}$/.test(deadline) || Number.isNaN(Date.parse(`${deadline}T00:00:00`)))) {
    return response.status(400).json({ error: "La date limite indiquée est invalide." });
  }
  const company = request.auth.user.companyName;
  if (!title || !location || !category || !type || description.length < 20) {
    return response.status(400).json({ error: "Vérifiez les champs obligatoires et rédigez une description d'au moins 20 caractères." });
  }
  if (!company) return response.status(400).json({ error: "Complétez le nom de votre entreprise dans les paramètres du profil." });

  const job = {
    id: crypto.randomUUID(),
    title,
    company,
    location,
    category,
    type,
    salary: salary || "Rémunération à discuter",
    description,
    initials: company.split(/\s+/).slice(0, 2).map((word) => word[0]).join("").toUpperCase(),
    color: "green",
    postedAt: "À l'instant",
    deadline,
    createdAt: new Date().toISOString(),
    featured: false,
    status: "pending_review",
  };
  database.prepare(`
    INSERT INTO jobs (id, title, company, location, category, type, salary, description, initials, color, posted_at, featured, owner_id, created_at, deadline, moderation_status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    job.id,
    job.title,
    job.company,
    job.location,
    job.category,
    job.type,
    job.salary,
    job.description,
    job.initials,
    job.color,
    job.postedAt,
    0,
    request.auth.user.id,
    job.createdAt,
    deadline,
    job.status,
  );
  return response.status(201).json(job);
});

app.post("/api/jobs/:jobId/applications", requireAuth, requireCsrf, requireRole("candidate"), (request, response) => {
  const job = database.prepare(`
    SELECT j.id FROM jobs j
    JOIN users u ON u.id = j.owner_id
    WHERE j.id = ? AND j.moderation_status = 'published'
      AND (j.deadline = '' OR j.deadline >= date('now'))
      AND u.company_verification_status = 'verified'
  `).get(request.params.jobId);
  if (!job) return response.status(404).json({ error: "Cette offre n'est plus disponible." });
  const message = cleanText(request.body?.message, 1200);
  const applicationId = crypto.randomUUID();

  try {
    database.prepare(`
      INSERT INTO applications (id, job_id, candidate_id, message, submitted_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(applicationId, job.id, request.auth.user.id, message, new Date().toISOString());
  } catch (error) {
    if (String(error.message).includes("UNIQUE constraint failed: applications.job_id, applications.candidate_id")) {
      return response.status(409).json({ error: "Vous avez déjà postulé à cette offre." });
    }
    throw error;
  }
  return response.status(201).json({ message: "Votre candidature a été enregistrée." });
});

app.get("/api/saved-jobs", requireAuth, requireRole("candidate"), (request, response) => {
  const jobs = database.prepare(`
    SELECT j.*, u.company_verification_status FROM saved_jobs s
    JOIN jobs j ON j.id = s.job_id
    JOIN users u ON u.id = j.owner_id
    WHERE s.user_id = ? ORDER BY s.created_at DESC
  `).all(request.auth.user.id);
  return response.json(jobs
    .filter((job) => job.moderation_status === "published"
      && (!job.deadline || job.deadline >= new Date().toISOString().slice(0, 10))
      && job.company_verification_status === "verified")
    .map(publicJob));
});

app.put("/api/jobs/:jobId/save", requireAuth, requireCsrf, requireRole("candidate"), (request, response) => {
  const job = database.prepare(`
    SELECT j.id FROM jobs j
    JOIN users u ON u.id = j.owner_id
    WHERE j.id = ? AND j.moderation_status = 'published'
      AND (j.deadline = '' OR j.deadline >= date('now'))
      AND u.company_verification_status = 'verified'
  `).get(request.params.jobId);
  if (!job) {
    return response.status(404).json({ error: "Cette offre n'existe pas." });
  }
  database.prepare("INSERT OR IGNORE INTO saved_jobs (user_id, job_id, created_at) VALUES (?, ?, ?)")
    .run(request.auth.user.id, request.params.jobId, new Date().toISOString());
  return response.json({ saved: true });
});

app.delete("/api/jobs/:jobId/save", requireAuth, requireCsrf, requireRole("candidate"), (request, response) => {
  database.prepare("DELETE FROM saved_jobs WHERE user_id = ? AND job_id = ?")
    .run(request.auth.user.id, request.params.jobId);
  return response.json({ saved: false });
});

app.post("/api/jobs/:jobId/reports", requireAuth, requireCsrf, (request, response) => {
  const reason = cleanText(request.body?.reason, 60);
  const details = cleanText(request.body?.details, 1000);
  if (!["Offre trompeuse", "Frais demandés", "Discrimination", "Autre"].includes(reason)) {
    return response.status(400).json({ error: "Choisissez un motif de signalement valide." });
  }
  const job = database.prepare(`
    SELECT j.id, j.owner_id FROM jobs j
    JOIN users u ON u.id = j.owner_id
    WHERE j.id = ? AND j.moderation_status = 'published'
      AND u.company_verification_status = 'verified'
      AND (j.deadline = '' OR j.deadline >= date('now'))
  `)
    .get(request.params.jobId);
  if (!job) return response.status(404).json({ error: "Cette offre n'est plus disponible." });
  if (job.owner_id === request.auth.user.id) {
    return response.status(403).json({ error: "Vous ne pouvez pas signaler votre propre offre." });
  }
  const existingReport = database.prepare(`
    SELECT id FROM job_reports WHERE job_id = ? AND reporter_id = ? AND status = 'pending'
  `).get(job.id, request.auth.user.id);
  if (existingReport) {
    return response.status(409).json({ error: "Vous avez déjà signalé cette offre. L'équipe examine votre signalement." });
  }
  try {
    database.prepare(`
      INSERT INTO job_reports (id, job_id, reporter_id, reason, details, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(crypto.randomUUID(), job.id, request.auth.user.id, reason, details, new Date().toISOString());
  } catch (error) {
    if (String(error.message).includes("UNIQUE constraint failed: job_reports.job_id, job_reports.reporter_id")) {
      return response.status(409).json({ error: "Vous avez déjà signalé cette offre. L'équipe examine votre signalement." });
    }
    throw error;
  }
  return response.status(201).json({ message: "Votre signalement a été transmis à l'équipe de modération." });
});

app.get("/api/notifications", requireAuth, (request, response) => {
  const notifications = database.prepare(`
    SELECT id, type, title, message, href, created_at AS createdAt
    FROM notifications WHERE user_id = ? AND read_at IS NULL
    ORDER BY created_at DESC LIMIT 20
  `).all(request.auth.user.id);
  return response.json(notifications);
});

app.patch("/api/notifications/:notificationId/read", requireAuth, requireCsrf, (request, response) => {
  const result = database.prepare(`
    UPDATE notifications SET read_at = ?
    WHERE id = ? AND user_id = ? AND read_at IS NULL
  `).run(new Date().toISOString(), request.params.notificationId, request.auth.user.id);
  if (!result.changes) return response.status(404).json({ error: "Notification introuvable ou déjà lue." });
  return response.json({ read: true });
});

app.use("/api/admin", adminRouter);
app.use("/api/auth", authRouter);
app.use("/api", (_request, response) => response.status(404).json({ error: "Route API introuvable." }));

app.use((error, _request, response, _next) => {
  console.error(error);
  if (response.headersSent) return;
  if (error?.code === "LIMIT_FILE_SIZE") {
    return response.status(413).json({ error: "La photo ne doit pas dépasser 3 Mo." });
  }
  if (error?.name === "MulterError") {
    return response.status(400).json({ error: "Fichier téléversé invalide." });
  }
  response.status(500).json({ error: "Une erreur est survenue. Merci de réessayer." });
});

app.use(express.static(clientDirectory));
app.get(/.*/, async (_request, response, next) => {
  try {
    await fs.access(path.join(clientDirectory, "index.html"));
    response.sendFile(path.join(clientDirectory, "index.html"));
  } catch (error) {
    if (error.code === "ENOENT") {
      return response.status(404).json({ error: "Application front-end non compilée." });
    }
    next(error);
  }
});

await initializeAdminAccount();
app.listen(port, () => {
  console.log(`SiaSia API disponible sur http://127.0.0.1:${port}`);
});

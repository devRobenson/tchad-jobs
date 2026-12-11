import express from "express";
import { database } from "./database.js";
import { requireAuth, requireCsrf, requireRole } from "./auth.js";
import { notifyCompanyFollowers } from "./notifications.js";
import { cleanText } from "./request-validation.js";

const adminRouter = express.Router();

adminRouter.use(requireAuth, requireRole("admin"));

adminRouter.get("/summary", (_request, response) => {
  const employers = database.prepare(`
    SELECT COUNT(*) AS count FROM users
    WHERE role = 'employer' AND company_verification_status = 'pending'
  `).get().count;
  const jobs = database.prepare("SELECT COUNT(*) AS count FROM jobs WHERE moderation_status = 'pending_review'").get().count;
  const reports = database.prepare("SELECT COUNT(*) AS count FROM job_reports WHERE status = 'pending'").get().count;
  return response.json({ employers, jobs, reports });
});

adminRouter.get("/employers", (_request, response) => {
  const employers = database.prepare(`
    SELECT id, full_name AS fullName, email, company_name AS companyName,
      city, company_verification_status AS status,
      company_verification_note AS note, created_at AS createdAt
    FROM users
    WHERE role = 'employer'
    ORDER BY CASE company_verification_status WHEN 'pending' THEN 0 WHEN 'verified' THEN 1 ELSE 2 END,
      created_at DESC
  `).all();
  return response.json(employers);
});

adminRouter.patch("/employers/:employerId/verification", requireCsrf, (request, response) => {
  const status = cleanText(request.body?.status, 20);
  const note = cleanText(request.body?.note, 500);
  if (!["verified", "rejected"].includes(status)) {
    return response.status(400).json({ error: "Statut de vérification invalide." });
  }
  const result = database.prepare(`
    UPDATE users SET company_verification_status = ?, company_verification_note = ?, updated_at = ?
    WHERE id = ? AND role = 'employer'
  `).run(status, note, new Date().toISOString(), request.params.employerId);
  if (!result.changes) return response.status(404).json({ error: "Compte recruteur introuvable." });
  return response.json({ status, note });
});

adminRouter.get("/jobs", (_request, response) => {
  const jobs = database.prepare(`
    SELECT j.id, j.title, j.company, j.location, j.category, j.type, j.salary,
      j.description, j.moderation_status AS status, j.moderation_note AS note,
      j.created_at AS createdAt, u.email AS employerEmail,
      u.company_verification_status AS companyStatus
    FROM jobs j
    LEFT JOIN users u ON u.id = j.owner_id
    ORDER BY CASE j.moderation_status WHEN 'pending_review' THEN 0 WHEN 'published' THEN 1 ELSE 2 END,
      j.created_at DESC
  `).all();
  return response.json(jobs);
});

adminRouter.patch("/jobs/:jobId/moderation", requireCsrf, (request, response) => {
  const status = cleanText(request.body?.status, 20);
  const note = cleanText(request.body?.note, 500);
  if (!["published", "rejected"].includes(status)) {
    return response.status(400).json({ error: "Statut de modération invalide." });
  }

  const job = database.prepare(`
    SELECT j.id, j.title, j.company, j.moderation_status AS status, u.company_verification_status AS companyStatus
    FROM jobs j
    LEFT JOIN users u ON u.id = j.owner_id
    WHERE j.id = ?
  `).get(request.params.jobId);
  if (!job) return response.status(404).json({ error: "Offre introuvable." });
  if (status === "published" && job.companyStatus !== "verified") {
    return response.status(409).json({ error: "Vérifiez d'abord l'entreprise avant de publier cette offre." });
  }

  database.exec("BEGIN IMMEDIATE");
  try {
    database.prepare("UPDATE jobs SET moderation_status = ?, moderation_note = ? WHERE id = ?")
      .run(status, note, job.id);
    if (status === "published" && job.status !== "published") {
      notifyCompanyFollowers({
        companyName: job.company,
        type: "company_job",
        title: "Nouvelle offre publiée",
        message: `${job.company} a publié « ${job.title} ».`,
        href: `/offres/${job.id}`,
        sourceId: job.id,
      });
    }
    database.exec("COMMIT");
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
  return response.json({ status, note });
});

adminRouter.get("/reports", (_request, response) => {
  const reports = database.prepare(`
    SELECT r.id, r.job_id AS jobId, r.reason, r.details,
      r.status, r.created_at AS createdAt, j.title AS jobTitle,
      j.company, j.moderation_status AS jobStatus, u.email AS reporterEmail
    FROM job_reports r
    JOIN jobs j ON j.id = r.job_id
    LEFT JOIN users u ON u.id = r.reporter_id
    WHERE r.status = 'pending'
    ORDER BY r.created_at ASC
  `).all();
  return response.json(reports);
});

adminRouter.patch("/reports/:reportId", requireCsrf, (request, response) => {
  const status = cleanText(request.body?.status, 20);
  if (!["resolved", "dismissed"].includes(status)) {
    return response.status(400).json({ error: "Décision de signalement invalide." });
  }
  const result = database.prepare(`
    UPDATE job_reports SET status = ?, reviewed_at = ?
    WHERE id = ? AND status = 'pending'
  `).run(status, new Date().toISOString(), request.params.reportId);
  if (!result.changes) return response.status(404).json({ error: "Signalement introuvable ou déjà traité." });
  return response.json({ status });
});

export default adminRouter;

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

const directory = path.dirname(fileURLToPath(import.meta.url));
const dataDirectory = path.join(directory, "data");
const databasePath = process.env.DATABASE_PATH || path.join(dataDirectory, "tapsia.sqlite");

fs.mkdirSync(path.dirname(databasePath), { recursive: true });

export const database = new DatabaseSync(databasePath);

database.exec(`
  PRAGMA foreign_keys = ON;
  PRAGMA busy_timeout = 5000;
  PRAGMA journal_mode = WAL;

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    full_name TEXT NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    role TEXT NOT NULL CHECK (role IN ('candidate', 'employer')),
    adult_confirmed_at TEXT NOT NULL,
    email_verified_at TEXT,
    city TEXT NOT NULL DEFAULT '',
    headline TEXT NOT NULL DEFAULT '',
    company_name TEXT NOT NULL DEFAULT '',
    bio TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS auth_sessions (
    token_hash TEXT PRIMARY KEY,
    csrf_hash TEXT NOT NULL,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS email_tokens (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    purpose TEXT NOT NULL CHECK (purpose IN ('verify', 'reset')),
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS recovery_codes (
    code_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    used_at TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS jobs (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    company TEXT NOT NULL,
    location TEXT NOT NULL,
    category TEXT NOT NULL,
    type TEXT NOT NULL,
    salary TEXT NOT NULL,
    description TEXT NOT NULL,
    initials TEXT NOT NULL,
    color TEXT NOT NULL,
    posted_at TEXT NOT NULL,
    featured INTEGER NOT NULL DEFAULT 0,
    owner_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS applications (
    id TEXT PRIMARY KEY,
    job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
    candidate_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    message TEXT NOT NULL DEFAULT '',
    submitted_at TEXT NOT NULL,
    UNIQUE (job_id, candidate_id)
  );

  CREATE INDEX IF NOT EXISTS auth_sessions_user_id_idx ON auth_sessions(user_id);
  CREATE INDEX IF NOT EXISTS email_tokens_user_id_idx ON email_tokens(user_id);
  CREATE INDEX IF NOT EXISTS jobs_owner_id_idx ON jobs(owner_id);
  CREATE INDEX IF NOT EXISTS applications_job_id_idx ON applications(job_id);
`);

const userColumns = database.prepare("PRAGMA table_info(users)").all();
const existingUserColumns = new Set(userColumns.map((column) => column.name));
const userMigrations = [
  ["photo_path", "TEXT NOT NULL DEFAULT ''"],
  ["skills", "TEXT NOT NULL DEFAULT ''"],
  ["theme", "TEXT NOT NULL DEFAULT 'light'"],
  ["privacy_profile", "INTEGER NOT NULL DEFAULT 1"],
  ["notifications_enabled", "INTEGER NOT NULL DEFAULT 1"],
  ["is_admin", "INTEGER NOT NULL DEFAULT 0"],
  ["company_verification_status", "TEXT NOT NULL DEFAULT 'pending'"],
  ["company_verification_note", "TEXT NOT NULL DEFAULT ''"],
];
for (const [name, definition] of userMigrations) {
  if (!existingUserColumns.has(name)) {
    database.exec(`ALTER TABLE users ADD COLUMN ${name} ${definition}`);
  }
}

database.exec(`
  CREATE TABLE IF NOT EXISTS company_subscriptions (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    company_name TEXT NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (user_id, company_name)
  );

  CREATE TABLE IF NOT EXISTS company_notes (
    id TEXT PRIMARY KEY,
    owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
`);

const applicationColumns = database.prepare("PRAGMA table_info(applications)").all();
if (!applicationColumns.some((column) => column.name === "status")) {
  database.exec("ALTER TABLE applications ADD COLUMN status TEXT NOT NULL DEFAULT 'Reçue'");
}
if (!applicationColumns.some((column) => column.name === "recruiter_message")) {
  database.exec("ALTER TABLE applications ADD COLUMN recruiter_message TEXT NOT NULL DEFAULT ''");
}

const jobColumns = database.prepare("PRAGMA table_info(jobs)").all();
if (!jobColumns.some((column) => column.name === "deadline")) {
  database.exec("ALTER TABLE jobs ADD COLUMN deadline TEXT NOT NULL DEFAULT ''");
}
if (!jobColumns.some((column) => column.name === "moderation_status")) {
  database.exec("ALTER TABLE jobs ADD COLUMN moderation_status TEXT NOT NULL DEFAULT 'published'");
}
if (!jobColumns.some((column) => column.name === "moderation_note")) {
  database.exec("ALTER TABLE jobs ADD COLUMN moderation_note TEXT NOT NULL DEFAULT ''");
}

database.exec(`
  CREATE TABLE IF NOT EXISTS saved_jobs (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    PRIMARY KEY (user_id, job_id)
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type TEXT NOT NULL CHECK (type IN ('company_job', 'company_note')),
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    href TEXT NOT NULL,
    source_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    read_at TEXT,
    UNIQUE (user_id, type, source_id)
  );

  CREATE TABLE IF NOT EXISTS job_reports (
    id TEXT PRIMARY KEY,
    job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
    reporter_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    reason TEXT NOT NULL,
    details TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'resolved', 'dismissed')),
    created_at TEXT NOT NULL,
    reviewed_at TEXT
  );

  CREATE UNIQUE INDEX IF NOT EXISTS job_reports_pending_reporter_idx
    ON job_reports (job_id, reporter_id) WHERE status = 'pending';
  CREATE INDEX IF NOT EXISTS notifications_user_created_idx ON notifications(user_id, created_at);
  CREATE INDEX IF NOT EXISTS job_reports_status_created_idx ON job_reports(status, created_at);
`);

// Plus de vérification par e-mail : les comptes restés en attente deviennent actifs.
database.exec("UPDATE users SET email_verified_at = created_at WHERE email_verified_at IS NULL");

database.prepare("DELETE FROM jobs WHERE id IN ('job-001', 'job-002', 'job-003', 'job-004', 'job-005', 'job-006')").run();

const jobCount = database.prepare("SELECT COUNT(*) AS count FROM jobs").get().count;
if (jobCount === 0) {
  const seedPath = path.join(dataDirectory, "jobs.json");
  const initialJobs = JSON.parse(fs.readFileSync(seedPath, "utf8"));
  const insertJob = database.prepare(`
    INSERT INTO jobs (id, title, company, location, category, type, salary, description, initials, color, posted_at, featured, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const now = new Date().toISOString();
  for (const job of initialJobs) {
    insertJob.run(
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
      job.featured ? 1 : 0,
      now,
    );
  }
}

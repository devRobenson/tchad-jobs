import crypto from "node:crypto";
import { database } from "./database.js";

export function notifyCompanyFollowers({ companyName, type, title, message, href, sourceId }) {
  const followers = database.prepare(`
    SELECT s.user_id AS userId
    FROM company_subscriptions s
    JOIN users u ON u.id = s.user_id
    WHERE lower(trim(s.company_name)) = lower(trim(?))
      AND u.notifications_enabled = 1
  `).all(companyName);
  const insert = database.prepare(`
    INSERT OR IGNORE INTO notifications (id, user_id, type, title, message, href, source_id, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const createdAt = new Date().toISOString();
  let created = 0;
  for (const follower of followers) {
    created += insert.run(
      crypto.randomUUID(),
      follower.userId,
      type,
      title,
      message,
      href,
      sourceId,
      createdAt,
    ).changes;
  }
  return created;
}

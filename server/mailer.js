import nodemailer from "nodemailer";

const smtpValues = {
  host: process.env.SMTP_HOST?.trim(),
  port: Number(process.env.SMTP_PORT) || 587,
  user: process.env.SMTP_USER?.trim(),
  password: process.env.SMTP_PASS,
  from: process.env.SMTP_FROM?.trim(),
};

const brevoApiKey = process.env.BREVO_API_KEY?.trim();
const hasSmtp = Boolean(smtpValues.host && smtpValues.user && smtpValues.password);
const isConfigured = Boolean(smtpValues.from && (brevoApiKey || hasSmtp));
const transporter = !brevoApiKey && isConfigured
  ? nodemailer.createTransport({
      host: smtpValues.host,
      port: smtpValues.port,
      secure: process.env.SMTP_SECURE === "true" || smtpValues.port === 465,
      auth: { user: smtpValues.user, pass: smtpValues.password },
    })
  : null;

export const appUrl = (process.env.APP_URL || "http://127.0.0.1:5173").replace(/\/+$/, "");
export const appOrigin = process.env.APP_ORIGIN?.replace(/\/+$/, "");
export const mailIsConfigured = isConfigured;
export const isProduction = process.env.NODE_ENV !== "development";

function parseSender(from) {
  const match = from.match(/^\s*"?(.*?)"?\s*<([^>]+)>\s*$/);
  if (!match) return { email: from, name: "SiaSia" };
  return { email: match[2].trim(), name: match[1] || "SiaSia" };
}

// L'API HTTPS de Brevo fonctionne même quand l'hébergeur bloque les ports SMTP.
async function sendWithBrevo({ to, subject, text }) {
  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": brevoApiKey, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ sender: parseSender(smtpValues.from), to: [{ email: to }], subject, textContent: text }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) {
    const details = await response.text().catch(() => "");
    const error = new Error(`Brevo a refusé l'envoi (${response.status}) : ${details.slice(0, 300)}`);
    console.error(error.message);
    throw error;
  }
}

export async function sendAccountEmail({ to, subject, text }) {
  if (brevoApiKey && isConfigured) return sendWithBrevo({ to, subject, text });
  if (!transporter) throw new Error("Le service d'envoi d'e-mails n'est pas configuré.");
  await transporter.sendMail({ from: smtpValues.from, to, subject, text });
}

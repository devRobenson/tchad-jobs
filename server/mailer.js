import nodemailer from "nodemailer";

const smtpValues = {
  host: process.env.SMTP_HOST?.trim(),
  port: Number(process.env.SMTP_PORT) || 587,
  user: process.env.SMTP_USER?.trim(),
  password: process.env.SMTP_PASS,
  from: process.env.SMTP_FROM?.trim(),
};

const isConfigured = Boolean(smtpValues.host && smtpValues.user && smtpValues.password && smtpValues.from);
const transporter = isConfigured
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

export async function sendAccountEmail({ to, subject, text }) {
  if (!transporter) throw new Error("Le service SMTP n'est pas configuré.");
  await transporter.sendMail({ from: smtpValues.from, to, subject, text });
}

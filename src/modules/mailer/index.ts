import nodemailer from "nodemailer";
import { getSmtpEnv } from "@/lib/env";

export interface SendMailInput {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

/**
 * Swap-ready SMTP mailer adapter.
 * Currently configured for personal Gmail SMTP (2FA + 16-char App Password).
 * Move to Brevo / Resend in MVP 3 strictly by changing SMTP_* env variables.
 */
export function isSmtpConfigured(): boolean {
  return Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);
}

function createTransporter() {
  const env = getSmtpEnv();
  return nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    auth: {
      user: env.SMTP_USER,
      pass: env.SMTP_PASS,
    },
  });
}

export async function sendMail({ to, subject, html, text }: SendMailInput) {
  const env = getSmtpEnv();
  const transporter = createTransporter();

  const info = await transporter.sendMail({
    from: env.SMTP_FROM,
    to,
    subject,
    html,
    text,
  });

  return {
    messageId: info.messageId,
    accepted: info.accepted,
  };
}

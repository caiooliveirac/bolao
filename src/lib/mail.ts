import nodemailer from "nodemailer";

import { env } from "@/env";

interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

/**
 * SMTP configurável por env (produção: Amazon SES). Sem SMTP_HOST — caso
 * típico de dev — a mensagem é logada no console em vez de enviada.
 */
export async function sendMail(message: MailMessage): Promise<void> {
  if (!env.SMTP_HOST) {
    console.log(
      `[mail][dev] para: ${message.to}\n[mail][dev] assunto: ${message.subject}\n${message.text}`,
    );
    return;
  }

  const transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    auth:
      env.SMTP_USER && env.SMTP_PASSWORD
        ? { user: env.SMTP_USER, pass: env.SMTP_PASSWORD }
        : undefined,
  });

  await transporter.sendMail({ from: env.EMAIL_FROM, ...message });
}

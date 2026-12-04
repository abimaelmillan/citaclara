import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../config/env.js';

let transporter: Transporter | null = null;

export function isMailConfigured(): boolean {
  const { host, user, pass } = env.mail;
  return Boolean(host && user && pass);
}

function getTransporter(): Transporter {
  transporter ??= nodemailer.createTransport({
    host: env.mail.host,
    port: env.mail.port,
    secure: env.mail.port === 465,
    auth: { user: env.mail.user, pass: env.mail.pass }
  });
  return transporter;
}

export async function sendMail(message: { to: string; subject: string; html: string; text: string }): Promise<void> {
  await getTransporter().sendMail({ from: env.mail.from, ...message });
}

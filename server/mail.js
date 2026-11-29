import nodemailer from 'nodemailer';
import { addNotification, getSettings, mailIsConfigured } from './db.js';

export { mailIsConfigured };

export async function notifyManagers({ kind, summary }) {
  const settings = getSettings();
  const to = process.env.NOTIFY_EMAIL || settings.contact_email;
  if (!process.env.SMTP_HOST || !to) {
    addNotification(kind, summary, 'non_configure');
    return { sent: false, reason: 'non_configure' };
  }
  try {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === '1',
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS || '' }
        : undefined,
    });
    await transporter.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to,
      subject: `[HOSPITALI'13] ${kind}`,
      text: summary,
    });
    addNotification(kind, summary, 'envoye');
    return { sent: true };
  } catch (error) {
    addNotification(kind, summary, 'echec', error.message);
    return { sent: false, reason: 'echec' };
  }
}

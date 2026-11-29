import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { fromRoot, resolveDataPath } from './paths.js';

function sessionSecret() {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16) {
    return process.env.SESSION_SECRET;
  }
  const file = fromRoot('data', 'session-secret');
  if (fs.existsSync(file)) return fs.readFileSync(file, 'utf8').trim();
  const secret = crypto.randomBytes(32).toString('hex');
  fs.mkdirSync(fromRoot('data'), { recursive: true });
  fs.writeFileSync(file, secret, { mode: 0o600 });
  console.warn("SESSION_SECRET est absent : un secret local a été écrit dans data/session-secret. Définissez SESSION_SECRET en production.");
  return secret;
}

const port = Number(process.env.PORT || 3000);

export const config = {
  port,
  host: '0.0.0.0',
  baseUrl: (process.env.BASE_URL || `http://127.0.0.1:${port}`).replace(/\/$/, ''),
  sessionSecret: sessionSecret(),
  cookieSecure: process.env.COOKIE_SECURE === '1' || process.env.RENDER === 'true',
  trustProxy: process.env.BEHIND_PROXY === '1' || process.env.RENDER === 'true',
  dbPath: resolveDataPath(process.env.DB_PATH, 'data/hospitali.sqlite'),
  uploadDir: resolveDataPath(process.env.UPLOAD_DIR, 'data/uploads'),
  loginMaxAttempts: Number(process.env.LOGIN_MAX_ATTEMPTS || 8),
  loginWindowMs: Number(process.env.LOGIN_WINDOW_MS || 15 * 60 * 1000),
  loginLimit: Number(process.env.LOGIN_LIMIT || 8),
  formMaxPerHour: Number(process.env.FORM_MAX_PER_HOUR || 10),
  isProd: process.env.NODE_ENV === 'production',
  sessionName: 'hospitali.sid',
};

import rateLimit from 'express-rate-limit';
import { config } from './config.js';
import { render, wantsJson } from './http.js';

async function tooMany(req, res, message) {
  if (wantsJson(req)) return res.status(429).json({ error: message });
  res.status(429);
  try {
    await render(res, 'pages/erreur', {
      title: "Trop de tentatives — HOSPITALI'13",
      description: message,
      kicker: 'Sécurité',
      heading: 'Trop de tentatives',
      message,
    });
  } catch {
    if (!res.headersSent) res.status(429).type('text').send(message);
  }
  return undefined;
}

const shared = {
  standardHeaders: true,
  legacyHeaders: false,
  validate: { xForwardedForHeader: false },
};

export const loginLimiter = rateLimit({
  ...shared,
  windowMs: config.loginWindowMs,
  limit: config.loginLimit,
  skipSuccessfulRequests: true,
  handler: (req, res) => tooMany(req, res, 'La connexion est temporairement bloquée pour cette adresse. Réessayez dans quelques minutes.'),
});

export const formLimiter = rateLimit({
  ...shared,
  windowMs: 60 * 60 * 1000,
  limit: config.formMaxPerHour,
  handler: (req, res) => tooMany(req, res, 'Le formulaire a été utilisé trop souvent depuis cette adresse. Réessayez plus tard.'),
});

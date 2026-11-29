import crypto from 'node:crypto';
import path from 'node:path';
import ejs from 'ejs';
import { config } from './config.js';
import { rootDir } from './paths.js';
import { can, publicUser } from './auth.js';
import { getSettings, getUserById } from './db.js';
import {
  breadcrumbLd,
  escapeHtml,
  fieldError,
  formatDate,
  formatDateTime,
  jsonLd,
  organizationLd,
  richText,
  sanitizeUrl,
} from './helpers.js';
import { icon } from './icons.js';
import { label } from './helpers.js';

const viewsDir = path.join(rootDir, 'views');

export function wantsJson(req) {
  const accept = req.get('accept') || '';
  return accept.includes('application/json') || req.get('x-requested-with') === 'fetch';
}

export function flash(req, type, message) {
  req.session.flash = { type, message: String(message || '').slice(0, 500) };
}

export async function render(res, view, data = {}, layout = 'layouts/public') {
  const locals = Object.assign(Object.create(null), res.locals, data);
  const body = await ejs.renderFile(path.join(viewsDir, `${view}.ejs`), locals, {
    cache: config.isProd,
  });
  const html = await ejs.renderFile(path.join(viewsDir, `${layout}.ejs`), Object.assign(Object.create(null), locals, { body }), {
    cache: config.isProd,
  });
  res.type('html').send(html);
}

export function attachLocals(req, res, next) {
  if (!req.session.csrf) req.session.csrf = crypto.randomBytes(32).toString('hex');
  res.locals.csrfToken = req.session.csrf;
  const row = req.session.userId ? getUserById(req.session.userId) : null;
  if (req.session.userId && (!row || !row.active)) req.session.userId = null;
  res.locals.user = row && row.active ? publicUser(row) : null;
  res.locals.settings = getSettings();
  res.locals.flash = req.session.flash || null;
  delete req.session.flash;
  res.locals.currentPath = req.path;
  res.locals.baseUrl = config.baseUrl;
  res.locals.canonical = `${config.baseUrl}${req.path}`;
  res.locals.year = new Date().getFullYear();
  res.locals.rich = richText;
  res.locals.icon = icon;
  res.locals.formatDate = formatDate;
  res.locals.formatDateTime = formatDateTime;
  res.locals.fieldError = fieldError;
  res.locals.sanitizeUrl = sanitizeUrl;
  res.locals.label = label;
  res.locals.can = (action) => can(res.locals.user, action);
  res.locals.isCurrent = (href) => (href === '/' ? req.path === '/' : req.path === href || req.path.startsWith(`${href}/`));
  res.locals.phaseOpen = res.locals.settings.project_phase === 'ouvert';
  res.locals.jsonLd = jsonLd;
  res.locals.organizationLd = organizationLd(config.baseUrl, res.locals.settings);
  res.locals.breadcrumbLd = (crumbs) => breadcrumbLd(config.baseUrl, crumbs);
  res.locals.escapeHtml = escapeHtml;
  next();
}

export function csrfGuard(req, res, next) {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return next();
  const type = req.get('content-type') || '';
  if (type.startsWith('multipart/form-data')) return next();
  if (!assertCsrf(req, res)) return undefined;
  return next();
}

export function assertCsrf(req, res) {
  const origin = req.get('origin');
  const expected = `${req.protocol}://${req.get('host')}`;
  // Certains navigateurs envoient « Origin: null » sur un formulaire de la même origine.
  // Le jeton reste obligatoire.
  if (origin && origin !== 'null' && origin !== expected) {
    rejectCsrf(req, res);
    return false;
  }
  const sent = String(req.body?._csrf || req.get('x-csrf-token') || '');
  const real = String(req.session?.csrf || '');
  const valid = sent.length === real.length && sent.length > 0
    && crypto.timingSafeEqual(Buffer.from(sent), Buffer.from(real));
  if (!valid) {
    rejectCsrf(req, res);
    return false;
  }
  return true;
}

function rejectCsrf(req, res) {
  if (wantsJson(req)) {
    res.status(403).json({ error: 'Jeton de sécurité refusé' });
    return;
  }
  res.status(403);
  render(res, 'pages/erreur', {
    title: "Action refusée — HOSPITALI'13",
    description: 'La demande a été refusée.',
    kicker: 'Sécurité',
    heading: 'Action refusée',
    message: 'Le jeton de sécurité est manquant ou expiré. Rechargez la page, puis renvoyez le formulaire.',
  }).catch(() => {
    if (!res.headersSent) res.status(403).type('text').send('Jeton de sécurité refusé');
  });
}

export async function deny(req, res) {
  if (wantsJson(req)) return res.status(403).json({ error: 'Accès refusé' });
  res.status(403);
  if (req.originalUrl.startsWith('/admin') && res.locals.user) {
    return render(res, 'admin/refus', {
      title: 'Accès refusé',
      heading: 'Accès refusé',
    }, 'layouts/admin');
  }
  return render(res, 'pages/erreur', {
    title: "Accès refusé — HOSPITALI'13",
    description: 'Accès refusé.',
    kicker: 'Accès',
    heading: 'Accès refusé',
    message: "Ce compte n'a pas l'autorisation d'effectuer cette action.",
  });
}

export function requirePerm(action) {
  return (req, res, next) => {
    if (!can(res.locals.user, action)) return deny(req, res);
    return next();
  };
}

export async function notFound(req, res) {
  res.status(404);
  return render(res, 'pages/erreur', {
    title: "Page introuvable — HOSPITALI'13",
    description: "La page demandée n'existe pas sur le site d'HOSPITALI'13.",
    kicker: '404',
    heading: "Cette page n'existe pas",
    message: "Le lien est peut-être ancien. Revenez à l'accueil ou parcourez le projet.",
    crumbs: [
      { href: '/', label: 'Accueil' },
      { href: '', label: 'Page introuvable' },
    ],
  });
}

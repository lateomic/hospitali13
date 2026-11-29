import compression from 'compression';
import express from 'express';
import session from 'express-session';
import helmet from 'helmet';
import { config } from './config.js';
import { cleanupSessions, db } from './db.js';
import { attachLocals, csrfGuard, notFound, render } from './http.js';
import { ensureSuperAdmin } from './create-admin.js';
import { seedReference } from './seed.js';
import { adminRouter } from './routes/admin.js';
import { formRouter } from './routes/forms.js';
import { publicRouter } from './routes/public.js';
import path from 'node:path';
import { rootDir } from './paths.js';

class SqliteStore extends session.Store {
  get(sid, callback) {
    try {
      const row = db.prepare('SELECT data, expires FROM sessions WHERE sid = ?').get(sid);
      if (!row || row.expires < Date.now()) {
        if (row) db.prepare('DELETE FROM sessions WHERE sid = ?').run(sid);
        return callback(null, null);
      }
      return callback(null, JSON.parse(row.data));
    } catch (error) {
      return callback(error);
    }
  }

  set(sid, sess, callback) {
    try {
      const expires = Date.now() + (sess.cookie?.maxAge || 8 * 60 * 60 * 1000);
      db.prepare(`INSERT INTO sessions (sid, data, expires) VALUES (?, ?, ?)
        ON CONFLICT(sid) DO UPDATE SET data = excluded.data, expires = excluded.expires`)
        .run(sid, JSON.stringify(sess), expires);
      return callback(null);
    } catch (error) {
      return callback(error);
    }
  }

  destroy(sid, callback) {
    try {
      db.prepare('DELETE FROM sessions WHERE sid = ?').run(sid);
      return callback(null);
    } catch (error) {
      return callback(error);
    }
  }

  touch(sid, sess, callback) {
    try {
      const expires = Date.now() + (sess.cookie?.maxAge || 8 * 60 * 60 * 1000);
      db.prepare('UPDATE sessions SET expires = ? WHERE sid = ?').run(expires, sid);
      return callback(null);
    } catch (error) {
      return callback(error);
    }
  }
}

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  if (config.trustProxy) app.set('trust proxy', 1);
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'"],
        imgSrc: ["'self'", 'data:'],
        fontSrc: ["'self'"],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        frameSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
        upgradeInsecureRequests: null,
      },
    },
    strictTransportSecurity: config.cookieSecure,
    crossOriginEmbedderPolicy: false,
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  }));
  app.use(compression());
  app.use((req, res, next) => {
    if (req.method === 'GET' && req.path.length > 1 && req.path.endsWith('/')) {
      return res.redirect(301, req.path.slice(0, -1) + req.url.slice(req.path.length));
    }
    return next();
  });
  app.use(express.static(path.join(rootDir, 'public'), { index: false, maxAge: '1h' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb', parameterLimit: 2000 }));
  app.use(express.json({ limit: '100kb' }));
  app.use(session({
    name: config.sessionName,
    secret: config.sessionSecret,
    resave: false,
    saveUninitialized: false,
    rolling: true,
    store: new SqliteStore(),
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: config.cookieSecure,
      maxAge: 8 * 60 * 60 * 1000,
      path: '/',
    },
  }));
  app.use(attachLocals);
  app.use(csrfGuard);
  app.use(publicRouter);
  app.use(formRouter);
  app.use('/admin', adminRouter);
  app.use((req, res, next) => {
    notFound(req, res).catch(next);
  });
  app.use((error, req, res, next) => {
    console.error(error);
    if (res.headersSent) return next(error);
    const message = error.publicMessage || (config.isProd
      ? 'Le service a rencontré un problème. Réessayez plus tard.'
      : error.message);
    res.status(500);
    return render(res, 'pages/erreur', {
      title: "Erreur — HOSPITALI'13",
      description: 'Une erreur est survenue.',
      kicker: 'Erreur',
      heading: 'Une erreur est survenue',
      message,
    }).catch(() => {
      if (!res.headersSent) res.status(500).type('text').send(message);
    });
  });
  seedReference();
  ensureSuperAdmin();
  cleanupSessions();
  return app;
}

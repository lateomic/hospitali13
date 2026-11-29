import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';
import { SETTING_KEYS } from './constants.js';
import { nowIso } from './helpers.js';

let DatabaseSync;
try {
  ({ DatabaseSync } = await import('node:sqlite'));
} catch (error) {
  console.error("HOSPITALI'13 nécessite Node.js 22.5 ou plus récent (module node:sqlite).");
  throw error;
}

fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });
fs.mkdirSync(config.uploadDir, { recursive: true });

export const db = new DatabaseSync(config.dbPath);
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  PRAGMA busy_timeout = 5000;

  CREATE TABLE IF NOT EXISTS teams (
    id INTEGER PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    position INTEGER NOT NULL,
    name TEXT NOT NULL,
    role_summary TEXT NOT NULL,
    missions TEXT NOT NULL DEFAULT '',
    human_needs TEXT NOT NULL DEFAULT '',
    skills TEXT NOT NULL DEFAULT '',
    materials TEXT NOT NULL DEFAULT '',
    manager_name TEXT,
    icon TEXT NOT NULL DEFAULT 'users',
    published INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT
  );

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    display_name TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('super_admin','admin','team_lead','editor','viewer')),
    team_id INTEGER REFERENCES teams(id) ON DELETE SET NULL,
    active INTEGER NOT NULL DEFAULT 1,
    failed_logins INTEGER NOT NULL DEFAULT 0,
    locked_until TEXT,
    created_at TEXT NOT NULL,
    last_login_at TEXT
  );

  CREATE TABLE IF NOT EXISTS sessions (
    sid TEXT PRIMARY KEY,
    data TEXT NOT NULL,
    expires INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS spaces (
    id INTEGER PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    position INTEGER NOT NULL,
    name TEXT NOT NULL,
    short_function TEXT NOT NULL,
    objectives TEXT NOT NULL DEFAULT '',
    organization TEXT NOT NULL DEFAULT '',
    materials TEXT NOT NULL DEFAULT '',
    specific_needs TEXT NOT NULL DEFAULT '',
    team_id INTEGER REFERENCES teams(id) ON DELETE SET NULL,
    icon TEXT NOT NULL,
    published INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT
  );

  CREATE TABLE IF NOT EXISTS schedule_slots (
    id INTEGER PRIMARY KEY,
    time_label TEXT NOT NULL,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    icon TEXT NOT NULL DEFAULT 'clipboard',
    sort_order INTEGER NOT NULL,
    published INTEGER NOT NULL DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS meals (
    id INTEGER PRIMARY KEY,
    time_label TEXT NOT NULL,
    name TEXT NOT NULL,
    icon TEXT NOT NULL DEFAULT 'cloche',
    note TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL,
    published INTEGER NOT NULL DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS needs (
    id INTEGER PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    board TEXT NOT NULL CHECK (board IN ('dispositif','restauration')),
    category TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    quantity TEXT,
    priority TEXT,
    status TEXT NOT NULL DEFAULT 'en_attente' CHECK (status IN ('en_attente','urgent','important','couvert')),
    contribution TEXT NOT NULL DEFAULT '',
    acceptance TEXT,
    unsuitable TEXT NOT NULL DEFAULT '',
    stock_status TEXT,
    icon TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0,
    published INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT
  );

  CREATE TABLE IF NOT EXISTS activities (
    id INTEGER PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    category TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    objective TEXT NOT NULL DEFAULT '',
    schedule_label TEXT,
    team_id INTEGER REFERENCES teams(id) ON DELETE SET NULL,
    materials TEXT NOT NULL DEFAULT '',
    participants_note TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'envisaged' CHECK (status IN ('envisaged','programmed')),
    sort_order INTEGER NOT NULL DEFAULT 0,
    published INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT
  );

  CREATE TABLE IF NOT EXISTS associations (
    id INTEGER PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    presentation TEXT NOT NULL DEFAULT '',
    missions TEXT NOT NULL DEFAULT '',
    website TEXT NOT NULL DEFAULT '',
    socials TEXT NOT NULL DEFAULT '{}',
    photo_path TEXT,
    photo_alt TEXT NOT NULL DEFAULT '',
    logo_path TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT
  );

  CREATE TABLE IF NOT EXISTS partners (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    website TEXT NOT NULL DEFAULT '',
    contact TEXT NOT NULL DEFAULT '',
    logo_path TEXT,
    logo_authorized INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'en_attente' CHECK (status IN ('en_attente','confirme','inactif')),
    published INTEGER NOT NULL DEFAULT 0,
    sort_order INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT
  );

  CREATE TABLE IF NOT EXISTS articles (
    id INTEGER PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    excerpt TEXT NOT NULL DEFAULT '',
    content TEXT NOT NULL DEFAULT '',
    cover_path TEXT,
    cover_alt TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT 'actualites',
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published')),
    published_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    author_id INTEGER
  );

  CREATE TABLE IF NOT EXISTS documents (
    id INTEGER PRIMARY KEY,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    file_path TEXT,
    original_name TEXT,
    published INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS media (
    id INTEGER PRIMARY KEY,
    entity_type TEXT NOT NULL,
    entity_id INTEGER NOT NULL,
    path TEXT NOT NULL,
    alt TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS applications (
    id INTEGER PRIMARY KEY,
    last_name TEXT NOT NULL,
    first_name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    skills TEXT NOT NULL DEFAULT '',
    availability TEXT NOT NULL DEFAULT '',
    teams TEXT NOT NULL DEFAULT '[]',
    experience TEXT NOT NULL DEFAULT '',
    message TEXT NOT NULL DEFAULT '',
    consent INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'nouvelle' CHECK (status IN ('nouvelle','etude','contact','acceptee','refusee','spam')),
    internal_notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS volunteers (
    id INTEGER PRIMARY KEY,
    application_id INTEGER,
    last_name TEXT NOT NULL,
    first_name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    skills TEXT NOT NULL DEFAULT '',
    availability TEXT NOT NULL DEFAULT '',
    team_id INTEGER REFERENCES teams(id) ON DELETE SET NULL,
    status TEXT NOT NULL DEFAULT 'actif' CHECK (status IN ('actif','en_pause','inactif')),
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY,
    category TEXT NOT NULL,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    organization TEXT NOT NULL DEFAULT '',
    subject TEXT NOT NULL DEFAULT '',
    message TEXT NOT NULL DEFAULT '',
    consent INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'nouvelle' CHECK (status IN ('nouvelle','en_cours','traitee','spam')),
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS indicators (
    key TEXT PRIMARY KEY,
    label TEXT NOT NULL,
    value TEXT,
    updated_at TEXT
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY,
    kind TEXT NOT NULL,
    summary TEXT NOT NULL,
    status TEXT NOT NULL,
    error TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS audit_log (
    id INTEGER PRIMARY KEY,
    user_id INTEGER,
    action TEXT NOT NULL,
    entity TEXT NOT NULL DEFAULT '',
    entity_id INTEGER,
    created_at TEXT NOT NULL
  );

  CREATE UNIQUE INDEX IF NOT EXISTS idx_volunteer_application
    ON volunteers(application_id) WHERE application_id IS NOT NULL;
  CREATE INDEX IF NOT EXISTS idx_articles_status ON articles(status, published_at);
  CREATE INDEX IF NOT EXISTS idx_needs_board ON needs(board, category, sort_order);
  CREATE INDEX IF NOT EXISTS idx_applications_status ON applications(status, created_at);
  CREATE INDEX IF NOT EXISTS idx_messages_status ON messages(status, created_at);
  CREATE INDEX IF NOT EXISTS idx_media_entity ON media(entity_type, entity_id);
`);

const cache = new Map();

function q(sql) {
  if (!cache.has(sql)) cache.set(sql, db.prepare(sql));
  return cache.get(sql);
}

export function transaction(fn) {
  db.exec('BEGIN');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    try { db.exec('ROLLBACK'); } catch { /* already closed */ }
    throw error;
  }
}

const SLUG_TABLES = new Set(['needs', 'articles', 'activities', 'spaces', 'teams', 'associations']);

export function slugTaken(table, slug, exceptId = 0) {
  if (!SLUG_TABLES.has(table)) throw new Error('Table refusée');
  const row = q(`SELECT id FROM ${table} WHERE slug = ?`).get(slug);
  return Boolean(row && row.id !== exceptId);
}

export function getSettings() {
  const rows = q('SELECT key, value FROM settings').all();
  const settings = Object.fromEntries(SETTING_KEYS.map((key) => [key, '']));
  for (const row of rows) settings[row.key] = row.value;
  return settings;
}

export function saveSettings(partial) {
  const stmt = q(`INSERT INTO settings (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value`);
  transaction(() => {
    for (const [key, value] of Object.entries(partial)) {
      if (!SETTING_KEYS.includes(key)) continue;
      stmt.run(key, String(value ?? ''));
    }
  });
}

export function putSetting(key, value) {
  q(`INSERT INTO settings (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value`).run(key, String(value ?? ''));
}

export function insertTeam(data) {
  const info = q(`INSERT INTO teams
    (slug, position, name, role_summary, missions, human_needs, skills, materials, manager_name, icon, published, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
    data.slug, data.position, data.name, data.role_summary, data.missions || '', data.human_needs || '',
    data.skills || '', data.materials || '', data.manager_name || null, data.icon || 'users',
    data.published === 0 ? 0 : 1, nowIso(),
  );
  return Number(info.lastInsertRowid);
}

export function insertSpaceRow(data) {
  const info = q(`INSERT INTO spaces
    (slug, position, name, short_function, objectives, organization, materials, specific_needs, team_id, icon, published, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`).run(
    data.slug, data.position, data.name, data.short_function, data.objectives || '', data.organization || '',
    data.materials || '', data.specific_needs || '', data.team_id, data.icon, nowIso(),
  );
  return Number(info.lastInsertRowid);
}

export function insertAssociation(data) {
  const info = q(`INSERT INTO associations
    (slug, name, presentation, missions, website, socials, photo_alt, sort_order, updated_at)
    VALUES (?, ?, '', '', '', '{}', '', ?, ?)`).run(data.slug, data.name, data.sort_order, nowIso());
  return Number(info.lastInsertRowid);
}

export function insertIndicator(key, label) {
  q('INSERT INTO indicators (key, label, value, updated_at) VALUES (?, ?, NULL, NULL)').run(key, label);
}

export function countTeams() {
  return q('SELECT COUNT(*) AS n FROM teams').get().n;
}

export function listTeams({ published } = {}) {
  if (published === undefined) return q('SELECT * FROM teams ORDER BY position, id').all();
  return q('SELECT * FROM teams WHERE published = ? ORDER BY position, id').all(published ? 1 : 0);
}

export function getTeam(slug) {
  return q('SELECT * FROM teams WHERE slug = ?').get(slug) || null;
}

export function getTeamById(id) {
  return q('SELECT * FROM teams WHERE id = ?').get(id) || null;
}

export function updateTeam(id, data) {
  q(`UPDATE teams SET slug = ?, position = ?, name = ?, role_summary = ?, missions = ?, human_needs = ?,
      skills = ?, materials = ?, manager_name = ?, icon = ?, published = ?, updated_at = ? WHERE id = ?`).run(
    data.slug, data.position, data.name, data.role_summary, data.missions, data.human_needs,
    data.skills, data.materials, data.manager_name, data.icon, data.published ? 1 : 0, nowIso(), id,
  );
}

const SPACE_SELECT = `SELECT spaces.*, teams.name AS team_name, teams.slug AS team_slug
  FROM spaces LEFT JOIN teams ON teams.id = spaces.team_id`;

export function listSpaces({ published } = {}) {
  if (published === undefined) return q(`${SPACE_SELECT} ORDER BY spaces.position, spaces.id`).all();
  return q(`${SPACE_SELECT} WHERE spaces.published = ? ORDER BY spaces.position, spaces.id`).all(published ? 1 : 0);
}

export function getSpace(slug) {
  return q(`${SPACE_SELECT} WHERE spaces.slug = ?`).get(slug) || null;
}

export function getSpaceById(id) {
  return q(`${SPACE_SELECT} WHERE spaces.id = ?`).get(id) || null;
}

export function updateSpace(id, data) {
  q(`UPDATE spaces SET slug = ?, position = ?, name = ?, short_function = ?, objectives = ?, organization = ?,
      materials = ?, specific_needs = ?, team_id = ?, icon = ?, published = ?, updated_at = ? WHERE id = ?`).run(
    data.slug, data.position, data.name, data.short_function, data.objectives, data.organization,
    data.materials, data.specific_needs, data.team_id, data.icon, data.published ? 1 : 0, nowIso(), id,
  );
}

export function listSlots({ published } = {}) {
  if (published === undefined) return q('SELECT * FROM schedule_slots ORDER BY sort_order, id').all();
  return q('SELECT * FROM schedule_slots WHERE published = ? ORDER BY sort_order, id').all(published ? 1 : 0);
}

export function getSlot(id) {
  return q('SELECT * FROM schedule_slots WHERE id = ?').get(id) || null;
}

export function insertSlot(data) {
  const info = q(`INSERT INTO schedule_slots (time_label, title, category, description, icon, sort_order, published)
    VALUES (?, ?, ?, ?, ?, ?, ?)`).run(
    data.time_label, data.title, data.category, data.description || '', data.icon || 'clipboard', data.sort_order || 0, data.published ? 1 : 0,
  );
  return Number(info.lastInsertRowid);
}

export function updateSlot(id, data) {
  q(`UPDATE schedule_slots SET time_label = ?, title = ?, category = ?, description = ?, icon = ?, sort_order = ?, published = ? WHERE id = ?`).run(
    data.time_label, data.title, data.category, data.description || '', data.icon || 'clipboard', data.sort_order || 0, data.published ? 1 : 0, id,
  );
}

export function deleteSlot(id) {
  q('DELETE FROM schedule_slots WHERE id = ?').run(id);
}

export function listMeals({ published } = {}) {
  if (published === undefined) return q('SELECT * FROM meals ORDER BY sort_order, id').all();
  return q('SELECT * FROM meals WHERE published = ? ORDER BY sort_order, id').all(published ? 1 : 0);
}

export function getMeal(id) {
  return q('SELECT * FROM meals WHERE id = ?').get(id) || null;
}

export function insertMeal(data) {
  const info = q(`INSERT INTO meals (time_label, name, icon, note, sort_order, published) VALUES (?, ?, ?, ?, ?, ?)`).run(
    data.time_label, data.name, data.icon || 'cloche', data.note || '', data.sort_order || 0, data.published ? 1 : 0,
  );
  return Number(info.lastInsertRowid);
}

export function updateMeal(id, data) {
  q(`UPDATE meals SET time_label = ?, name = ?, icon = ?, note = ?, sort_order = ?, published = ? WHERE id = ?`).run(
    data.time_label, data.name, data.icon || 'cloche', data.note || '', data.sort_order || 0, data.published ? 1 : 0, id,
  );
}

export function deleteMeal(id) {
  q('DELETE FROM meals WHERE id = ?').run(id);
}

export function listNeeds({ board, category, published } = {}) {
  const where = [];
  const params = [];
  if (board) { where.push('board = ?'); params.push(board); }
  if (category) { where.push('category = ?'); params.push(category); }
  if (published !== undefined) { where.push('published = ?'); params.push(published ? 1 : 0); }
  const sql = `SELECT * FROM needs ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY sort_order, id`;
  return q(sql).all(...params);
}

export function getNeed(slug) {
  return q('SELECT * FROM needs WHERE slug = ?').get(slug) || null;
}

export function getNeedById(id) {
  return q('SELECT * FROM needs WHERE id = ?').get(id) || null;
}

export function insertNeed(data) {
  const info = q(`INSERT INTO needs
    (slug, board, category, title, description, quantity, priority, status, contribution, acceptance, unsuitable, stock_status, icon, sort_order, published, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
    data.slug, data.board, data.category, data.title, data.description || '', data.quantity, data.priority,
    data.status, data.contribution || '', data.acceptance, data.unsuitable || '', data.stock_status,
    data.icon, data.sort_order || 0, data.published ? 1 : 0, nowIso(),
  );
  return Number(info.lastInsertRowid);
}

export function updateNeed(id, data) {
  q(`UPDATE needs SET slug = ?, board = ?, category = ?, title = ?, description = ?, quantity = ?, priority = ?, status = ?,
      contribution = ?, acceptance = ?, unsuitable = ?, stock_status = ?, icon = ?, sort_order = ?, published = ?, updated_at = ?
      WHERE id = ?`).run(
    data.slug, data.board, data.category, data.title, data.description || '', data.quantity, data.priority, data.status,
    data.contribution || '', data.acceptance, data.unsuitable || '', data.stock_status, data.icon, data.sort_order || 0,
    data.published ? 1 : 0, nowIso(), id,
  );
}

export function deleteNeed(id) {
  q('DELETE FROM needs WHERE id = ?').run(id);
}

const ACTIVITY_SELECT = `SELECT activities.*, teams.name AS team_name, teams.slug AS team_slug
  FROM activities LEFT JOIN teams ON teams.id = activities.team_id`;

export function listActivities({ published, status } = {}) {
  const where = [];
  const params = [];
  if (published !== undefined) { where.push('activities.published = ?'); params.push(published ? 1 : 0); }
  if (status) { where.push('activities.status = ?'); params.push(status); }
  const sql = `${ACTIVITY_SELECT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY activities.sort_order, activities.id`;
  return q(sql).all(...params);
}

export function getActivity(slug) {
  return q(`${ACTIVITY_SELECT} WHERE activities.slug = ?`).get(slug) || null;
}

export function getActivityById(id) {
  return q(`${ACTIVITY_SELECT} WHERE activities.id = ?`).get(id) || null;
}

export function insertActivity(data) {
  const info = q(`INSERT INTO activities
    (slug, category, title, description, objective, schedule_label, team_id, materials, participants_note, status, sort_order, published, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
    data.slug, data.category, data.title, data.description || '', data.objective || '', data.schedule_label,
    data.team_id, data.materials || '', data.participants_note || '', data.status, data.sort_order || 0,
    data.published ? 1 : 0, nowIso(),
  );
  return Number(info.lastInsertRowid);
}

export function updateActivity(id, data) {
  q(`UPDATE activities SET slug = ?, category = ?, title = ?, description = ?, objective = ?, schedule_label = ?, team_id = ?,
      materials = ?, participants_note = ?, status = ?, sort_order = ?, published = ?, updated_at = ? WHERE id = ?`).run(
    data.slug, data.category, data.title, data.description || '', data.objective || '', data.schedule_label, data.team_id,
    data.materials || '', data.participants_note || '', data.status, data.sort_order || 0, data.published ? 1 : 0, nowIso(), id,
  );
}

export function deleteActivity(id) {
  q('DELETE FROM media WHERE entity_type = ? AND entity_id = ?').run('activity', id);
  q('DELETE FROM activities WHERE id = ?').run(id);
}

export function listAssociations() {
  return q('SELECT * FROM associations ORDER BY sort_order, id').all();
}

export function getAssociation(id) {
  return q('SELECT * FROM associations WHERE id = ?').get(id) || null;
}

export function getAssociationBySlug(slug) {
  return q('SELECT * FROM associations WHERE slug = ?').get(slug) || null;
}

export function updateAssociation(id, data) {
  q(`UPDATE associations SET name = ?, presentation = ?, missions = ?, website = ?, socials = ?, photo_path = ?,
      photo_alt = ?, logo_path = ?, updated_at = ? WHERE id = ?`).run(
    data.name, data.presentation || '', data.missions || '', data.website || '', data.socials || '{}',
    data.photo_path, data.photo_alt || '', data.logo_path, nowIso(), id,
  );
}

export function listPartners({ published } = {}) {
  if (published === undefined) return q('SELECT * FROM partners ORDER BY sort_order, name, id').all();
  return q('SELECT * FROM partners WHERE published = ? ORDER BY sort_order, name, id').all(published ? 1 : 0);
}

export function getPartner(id) {
  return q('SELECT * FROM partners WHERE id = ?').get(id) || null;
}

export function insertPartner(data) {
  const info = q(`INSERT INTO partners
    (name, category, description, website, contact, logo_path, logo_authorized, status, published, sort_order, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
    data.name, data.category, data.description || '', data.website || '', data.contact || '', data.logo_path,
    data.logo_authorized ? 1 : 0, data.status, data.published ? 1 : 0, data.sort_order || 0, nowIso(),
  );
  return Number(info.lastInsertRowid);
}

export function updatePartner(id, data) {
  q(`UPDATE partners SET name = ?, category = ?, description = ?, website = ?, contact = ?, logo_path = ?,
      logo_authorized = ?, status = ?, published = ?, sort_order = ?, updated_at = ? WHERE id = ?`).run(
    data.name, data.category, data.description || '', data.website || '', data.contact || '', data.logo_path,
    data.logo_authorized ? 1 : 0, data.status, data.published ? 1 : 0, data.sort_order || 0, nowIso(), id,
  );
}

export function deletePartner(id) {
  q('DELETE FROM partners WHERE id = ?').run(id);
}

export function listArticles({ status, limit } = {}) {
  if (status && limit) {
    return q(`SELECT * FROM articles WHERE status = ? ORDER BY COALESCE(published_at, updated_at) DESC, id DESC LIMIT ?`).all(status, Number(limit));
  }
  if (status) return q(`SELECT * FROM articles WHERE status = ? ORDER BY COALESCE(published_at, updated_at) DESC, id DESC`).all(status);
  return q('SELECT * FROM articles ORDER BY updated_at DESC, id DESC').all();
}

export function getArticle(slug) {
  return q('SELECT * FROM articles WHERE slug = ?').get(slug) || null;
}

export function getArticleById(id) {
  return q('SELECT * FROM articles WHERE id = ?').get(id) || null;
}

export function insertArticle(data) {
  const info = q(`INSERT INTO articles
    (slug, title, excerpt, content, cover_path, cover_alt, category, status, published_at, created_at, updated_at, author_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
    data.slug, data.title, data.excerpt || '', data.content || '', data.cover_path, data.cover_alt || '',
    data.category, data.status, data.published_at, data.created_at || nowIso(), nowIso(), data.author_id || null,
  );
  return Number(info.lastInsertRowid);
}

export function updateArticle(id, data) {
  q(`UPDATE articles SET slug = ?, title = ?, excerpt = ?, content = ?, cover_path = ?, cover_alt = ?, category = ?,
      status = ?, published_at = ?, updated_at = ? WHERE id = ?`).run(
    data.slug, data.title, data.excerpt || '', data.content || '', data.cover_path, data.cover_alt || '',
    data.category, data.status, data.published_at, nowIso(), id,
  );
}

export function deleteArticle(id) {
  q('DELETE FROM articles WHERE id = ?').run(id);
}

export function listDocuments({ published, category } = {}) {
  const where = [];
  const params = [];
  if (published !== undefined) { where.push('published = ?'); params.push(published ? 1 : 0); }
  if (category) { where.push('category = ?'); params.push(category); }
  const sql = `SELECT * FROM documents ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY id DESC`;
  return q(sql).all(...params);
}

export function latestDocument(category) {
  return q('SELECT * FROM documents WHERE category = ? AND published = 1 AND file_path IS NOT NULL ORDER BY id DESC LIMIT 1').get(category) || null;
}

export function getDocument(id) {
  return q('SELECT * FROM documents WHERE id = ?').get(id) || null;
}

export function insertDocument(data) {
  const info = q(`INSERT INTO documents (title, category, description, file_path, original_name, published, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)`).run(
    data.title, data.category, data.description || '', data.file_path, data.original_name, data.published ? 1 : 0, nowIso(),
  );
  return Number(info.lastInsertRowid);
}

export function updateDocument(id, data) {
  q(`UPDATE documents SET title = ?, category = ?, description = ?, file_path = ?, original_name = ?, published = ? WHERE id = ?`).run(
    data.title, data.category, data.description || '', data.file_path, data.original_name, data.published ? 1 : 0, id,
  );
}

export function deleteDocument(id) {
  q('DELETE FROM documents WHERE id = ?').run(id);
}

export function listMedia(entityType, entityId) {
  return q('SELECT * FROM media WHERE entity_type = ? AND entity_id = ? ORDER BY sort_order, id').all(entityType, entityId);
}

export function addMedia(data) {
  const info = q(`INSERT INTO media (entity_type, entity_id, path, alt, sort_order) VALUES (?, ?, ?, ?, ?)`).run(
    data.entity_type, data.entity_id, data.path, data.alt, data.sort_order || 0,
  );
  return Number(info.lastInsertRowid);
}

export function getMedia(id) {
  return q('SELECT * FROM media WHERE id = ?').get(id) || null;
}

export function deleteMedia(id) {
  q('DELETE FROM media WHERE id = ?').run(id);
}

export function insertApplication(data) {
  const ts = nowIso();
  const info = q(`INSERT INTO applications
    (last_name, first_name, email, phone, skills, availability, teams, experience, message, consent, status, internal_notes, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?)`).run(
    data.last_name, data.first_name, data.email, data.phone || '', data.skills || '', data.availability || '',
    JSON.stringify(data.teams || []), data.experience || '', data.message || '', data.consent ? 1 : 0,
    data.status || 'nouvelle', ts, ts,
  );
  return Number(info.lastInsertRowid);
}

export function listApplications() {
  return q("SELECT * FROM applications WHERE status != 'spam' ORDER BY id DESC").all();
}

export function getApplication(id) {
  return q('SELECT * FROM applications WHERE id = ?').get(id) || null;
}

export function updateApplication(id, data) {
  q(`UPDATE applications SET status = ?, internal_notes = ?, updated_at = ? WHERE id = ?`).run(
    data.status, data.internal_notes || '', nowIso(), id,
  );
}

export function deleteApplication(id) {
  q('DELETE FROM volunteers WHERE application_id = ?').run(id);
  q('DELETE FROM applications WHERE id = ?').run(id);
}

export function listVolunteers() {
  return q(`SELECT volunteers.*, teams.name AS team_name, teams.slug AS team_slug
    FROM volunteers LEFT JOIN teams ON teams.id = volunteers.team_id
    ORDER BY volunteers.id DESC`).all();
}

export function getVolunteer(id) {
  return q(`SELECT volunteers.*, teams.name AS team_name FROM volunteers
    LEFT JOIN teams ON teams.id = volunteers.team_id WHERE volunteers.id = ?`).get(id) || null;
}

export function getVolunteerByApplication(applicationId) {
  return q('SELECT * FROM volunteers WHERE application_id = ?').get(applicationId) || null;
}

export function insertVolunteer(data) {
  const ts = nowIso();
  const info = q(`INSERT INTO volunteers
    (application_id, last_name, first_name, email, phone, skills, availability, team_id, status, notes, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
    data.application_id || null, data.last_name, data.first_name, data.email, data.phone || '',
    data.skills || '', data.availability || '', data.team_id, data.status || 'actif', data.notes || '', ts, ts,
  );
  return Number(info.lastInsertRowid);
}

export function updateVolunteer(id, data) {
  q(`UPDATE volunteers SET last_name = ?, first_name = ?, email = ?, phone = ?, skills = ?, availability = ?,
      team_id = ?, status = ?, notes = ?, updated_at = ? WHERE id = ?`).run(
    data.last_name, data.first_name, data.email, data.phone || '', data.skills || '', data.availability || '',
    data.team_id, data.status, data.notes || '', nowIso(), id,
  );
}

export function deleteVolunteer(id) {
  q('DELETE FROM volunteers WHERE id = ?').run(id);
}

export function insertMessage(data) {
  const info = q(`INSERT INTO messages
    (category, name, email, phone, organization, subject, message, consent, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
    data.category, data.name, data.email, data.phone || '', data.organization || '', data.subject || '',
    data.message, data.consent ? 1 : 0, data.status || 'nouvelle', nowIso(),
  );
  return Number(info.lastInsertRowid);
}

export function listMessages() {
  return q("SELECT * FROM messages WHERE status != 'spam' ORDER BY id DESC").all();
}

export function getMessage(id) {
  return q('SELECT * FROM messages WHERE id = ?').get(id) || null;
}

export function updateMessage(id, status) {
  q('UPDATE messages SET status = ? WHERE id = ?').run(status, id);
}

export function deleteMessage(id) {
  q('DELETE FROM messages WHERE id = ?').run(id);
}

export function listIndicators() {
  return q('SELECT * FROM indicators ORDER BY rowid').all();
}

export function setIndicator(key, value) {
  q('UPDATE indicators SET value = ?, updated_at = ? WHERE key = ?').run(value, value ? nowIso() : null, key);
}

export function countUsers() {
  return q('SELECT COUNT(*) AS n FROM users').get().n;
}

export function listUsers() {
  return q(`SELECT users.id, users.email, users.display_name, users.role, users.team_id, users.active,
      users.failed_logins, users.locked_until, users.created_at, users.last_login_at, teams.name AS team_name
    FROM users LEFT JOIN teams ON teams.id = users.team_id ORDER BY users.id`).all();
}

export function getUserById(id) {
  return q('SELECT * FROM users WHERE id = ?').get(id) || null;
}

export function getUserByEmail(email) {
  return q('SELECT * FROM users WHERE email = ?').get(String(email || '').toLowerCase()) || null;
}

export function insertUser(data) {
  const info = q(`INSERT INTO users (email, password_hash, display_name, role, team_id, active, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)`).run(
    data.email.toLowerCase(), data.password_hash, data.display_name, data.role, data.team_id || null,
    data.active === 0 ? 0 : 1, nowIso(),
  );
  return Number(info.lastInsertRowid);
}

export function updateUser(id, data) {
  if (data.password_hash) {
    q(`UPDATE users SET email = ?, display_name = ?, role = ?, team_id = ?, active = ?, password_hash = ?, failed_logins = 0, locked_until = NULL WHERE id = ?`).run(
      data.email.toLowerCase(), data.display_name, data.role, data.team_id || null, data.active ? 1 : 0, data.password_hash, id,
    );
    return;
  }
  q(`UPDATE users SET email = ?, display_name = ?, role = ?, team_id = ?, active = ? WHERE id = ?`).run(
    data.email.toLowerCase(), data.display_name, data.role, data.team_id || null, data.active ? 1 : 0, id,
  );
}

export function registerLoginFailure(id) {
  const user = getUserById(id);
  if (!user) return;
  const fails = Number(user.failed_logins || 0) + 1;
  let locked = user.locked_until;
  if (fails >= config.loginMaxAttempts) {
    locked = new Date(Date.now() + config.loginWindowMs).toISOString();
  }
  q('UPDATE users SET failed_logins = ?, locked_until = ? WHERE id = ?').run(fails, locked, id);
}

export function registerLoginSuccess(id) {
  q('UPDATE users SET failed_logins = 0, locked_until = NULL, last_login_at = ? WHERE id = ?').run(nowIso(), id);
}

export function countActiveSuperAdmins(exceptId = 0) {
  return q("SELECT COUNT(*) AS n FROM users WHERE role = 'super_admin' AND active = 1 AND id != ?").get(exceptId).n;
}

export function addNotification(kind, summary, status, error = '') {
  q('INSERT INTO notifications (kind, summary, status, error, created_at) VALUES (?, ?, ?, ?, ?)').run(
    kind, summary.slice(0, 500), status, String(error || '').slice(0, 300), nowIso(),
  );
}

export function listNotifications(limit = 8) {
  return q('SELECT * FROM notifications ORDER BY id DESC LIMIT ?').all(limit);
}

export function mailIsConfigured() {
  return Boolean(process.env.SMTP_HOST && (process.env.NOTIFY_EMAIL || getSettings().contact_email));
}

export function addAudit(userId, action, entity = '', entityId = null) {
  q('INSERT INTO audit_log (user_id, action, entity, entity_id, created_at) VALUES (?, ?, ?, ?, ?)').run(
    userId || null, action, entity, entityId, nowIso(),
  );
}

export function listAudit(limit = 80) {
  return q(`SELECT audit_log.*, users.display_name, users.email
    FROM audit_log LEFT JOIN users ON users.id = audit_log.user_id
    ORDER BY audit_log.id DESC LIMIT ?`).all(limit);
}

export function dashboardCounts() {
  return {
    applicationsNew: q("SELECT COUNT(*) AS n FROM applications WHERE status = 'nouvelle'").get().n,
    messagesNew: q("SELECT COUNT(*) AS n FROM messages WHERE status = 'nouvelle'").get().n,
    drafts: q("SELECT COUNT(*) AS n FROM articles WHERE status = 'draft'").get().n,
    needsPublished: q('SELECT COUNT(*) AS n FROM needs WHERE published = 1 AND board = ?').get('dispositif').n,
    needsUrgent: q("SELECT COUNT(*) AS n FROM needs WHERE published = 1 AND status = 'urgent'").get().n,
    partnersPending: q("SELECT COUNT(*) AS n FROM partners WHERE status = 'en_attente'").get().n,
    volunteers: q('SELECT COUNT(*) AS n FROM volunteers').get().n,
  };
}

export function cleanupSessions() {
  q('DELETE FROM sessions WHERE expires < ?').run(Date.now());
}

export function fileVisibility(name) {
  if (!name || !/^[a-f0-9]{32}\.(jpg|jpeg|png|webp|gif|pdf)$/i.test(name)) return 'deny';
  const settings = getSettings();
  if (settings.logo_hospitali === name || settings.hero_image === name) return 'public';
  if (q('SELECT id FROM associations WHERE logo_path = ? OR photo_path = ?').get(name, name)) return 'public';
  const partner = q('SELECT published, logo_authorized FROM partners WHERE logo_path = ?').get(name);
  if (partner) return partner.published && partner.logo_authorized ? 'public' : 'private';
  const article = q('SELECT status FROM articles WHERE cover_path = ?').get(name);
  if (article) return article.status === 'published' ? 'public' : 'private';
  const doc = q('SELECT published FROM documents WHERE file_path = ?').get(name);
  if (doc) return doc.published ? 'public' : 'private';
  const medias = q('SELECT entity_type, entity_id FROM media WHERE path = ?').all(name);
  if (!medias.length && !partner && !article && !doc) return 'deny';
  for (const item of medias) {
    if (item.entity_type === 'space') {
      const space = q('SELECT published FROM spaces WHERE id = ?').get(item.entity_id);
      if (space?.published) return 'public';
      return 'private';
    }
    if (item.entity_type === 'activity') {
      const activity = q('SELECT published FROM activities WHERE id = ?').get(item.entity_id);
      if (activity?.published) return 'public';
      return 'private';
    }
    if (item.entity_type === 'association') return 'public';
  }
  return medias.length ? 'private' : 'deny';
}

export function isFileReferenced(name) {
  return fileVisibility(name) !== 'deny';
}

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { config } from './config.js';
import { isFileReferenced } from './db.js';

fs.mkdirSync(config.uploadDir, { recursive: true });

const IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif']);
const DOC_EXT = new Set(['.pdf', '.jpg', '.jpeg', '.png', '.webp']);

function allowedExt(field, ext) {
  if (field === 'document') return DOC_EXT.has(ext);
  return IMAGE_EXT.has(ext);
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, config.uploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    cb(null, `${crypto.randomBytes(16).toString('hex')}${ext}`);
  },
});

function fileFilter(req, file, cb) {
  const ext = path.extname(file.originalname || '').toLowerCase();
  if (!allowedExt(file.fieldname, ext)) {
    const error = new Error('type');
    error.publicMessage = 'Type de fichier non accepté. Images JPG, PNG, WEBP ou GIF ; documents PDF ou image.';
    return cb(error);
  }
  return cb(null, true);
}

export const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 8 * 1024 * 1024, files: 8 },
});

function magicOk(ext, buf) {
  if ((ext === '.jpg' || ext === '.jpeg') && buf[0] === 0xff && buf[1] === 0xd8) return true;
  if (ext === '.png' && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return true;
  if (ext === '.gif' && buf.slice(0, 3).toString() === 'GIF') return true;
  if (ext === '.webp' && buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP') return true;
  if (ext === '.pdf' && buf.slice(0, 4).toString() === '%PDF') return true;
  return false;
}

export function assertMagic(file) {
  if (!file) return;
  const ext = path.extname(file.filename).toLowerCase();
  const fd = fs.openSync(file.path, 'r');
  const buf = Buffer.alloc(16);
  try {
    fs.readSync(fd, buf, 0, 16, 0);
  } finally {
    fs.closeSync(fd);
  }
  if (!magicOk(ext, buf)) {
    fs.unlinkSync(file.path);
    const error = new Error('magic');
    error.publicMessage = 'Le contenu du fichier ne correspond pas à son type.';
    throw error;
  }
}

export function safeOriginalName(name) {
  const base = path.basename(String(name || 'document'))
    .replace(/[^\w.\- ()àâäéèêëïîôùûüçÀÂÄÉÈÊËÏÎÔÙÛÜÇ]+/g, '_')
    .slice(0, 80);
  return base || 'document';
}

export function unlinkIfOrphan(name) {
  if (!name || !/^[a-f0-9]{32}\./i.test(name)) return;
  if (isFileReferenced(name)) return;
  fs.unlink(path.join(config.uploadDir, path.basename(name)), () => {});
}

export function uploadError(error) {
  if (!error) return 'Envoi de fichier impossible.';
  if (error.publicMessage) return error.publicMessage;
  if (error.code === 'LIMIT_FILE_SIZE') return 'Fichier trop volumineux (8 Mo maximum).';
  return 'Envoi de fichier impossible.';
}

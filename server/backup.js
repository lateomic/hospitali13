import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { db } from './db.js';
import { fromRoot } from './paths.js';

export function backupTo(dest) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  if (fs.existsSync(dest)) fs.unlinkSync(dest);
  const escaped = dest.replaceAll("'", "''");
  db.exec(`VACUUM INTO '${escaped}'`);
  return dest;
}

const isDirect = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirect) {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const dest = fromRoot('data', 'backups', `hospitali-${stamp}.sqlite`);
  backupTo(dest);
  console.log(`Sauvegarde écrite : ${dest}`);
}

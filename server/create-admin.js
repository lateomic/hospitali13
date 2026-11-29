import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import { getUserByEmail, insertUser, updateUser } from './db.js';
import { seedReference } from './seed.js';

const email = String(process.env.HOSPITALI_ADMIN_EMAIL || '').trim().toLowerCase();
const password = String(process.env.HOSPITALI_ADMIN_PASSWORD || '');
const name = String(process.env.HOSPITALI_ADMIN_NAME || 'Super administrateur').trim() || 'Super administrateur';
const update = process.argv.includes('--update');

export function ensureSuperAdmin() {
  if (!email && !password) return { created: false, reason: 'absent' };
  if (!email || !password) {
    console.warn("HOSPITALI_ADMIN_EMAIL et HOSPITALI_ADMIN_PASSWORD doivent être définis ensemble. Aucun compte créé.");
    return { created: false, reason: 'incomplete' };
  }
  if (password.length < 12) {
    console.warn("HOSPITALI_ADMIN_PASSWORD doit contenir au moins 12 caractères. Aucun compte créé.");
    return { created: false, reason: 'weak' };
  }
  seedReference();
  const existing = getUserByEmail(email);
  if (existing) {
    console.log(`Super administrateur déjà présent (${email}). Aucune modification.`);
    return { created: false, reason: 'exists' };
  }
  insertUser({
    email,
    password_hash: bcrypt.hashSync(password, 12),
    display_name: name,
    role: 'super_admin',
    team_id: null,
    active: 1,
  });
  console.log(`Super administrateur créé : ${email}`);
  return { created: true, reason: 'created' };
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isCli) {
  if (update) {
    if (!email || !password) {
      console.error('Définissez HOSPITALI_ADMIN_EMAIL et HOSPITALI_ADMIN_PASSWORD.');
      process.exit(1);
    }
    if (password.length < 12) {
      console.error('Le mot de passe doit contenir au moins 12 caractères.');
      process.exit(1);
    }
    seedReference();
    const existing = getUserByEmail(email);
    if (!existing) {
      console.error('Aucun compte avec cet e-mail. Lancez sans --update pour le créer.');
      process.exit(1);
    }
    updateUser(existing.id, {
      email,
      display_name: name,
      role: 'super_admin',
      team_id: existing.team_id,
      active: 1,
      password_hash: bcrypt.hashSync(password, 12),
    });
    console.log(`Mot de passe mis à jour pour ${email}.`);
    process.exit(0);
  }

  const result = ensureSuperAdmin();
  if (result.reason === 'absent' || result.reason === 'incomplete') {
    console.error('Définissez HOSPITALI_ADMIN_EMAIL et HOSPITALI_ADMIN_PASSWORD.');
    process.exit(1);
  }
  if (result.reason === 'weak') {
    console.error('Le mot de passe doit contenir au moins 12 caractères.');
    process.exit(1);
  }
  if (result.reason === 'exists') {
    console.error('Un compte existe déjà avec cet e-mail. Relancez avec --update pour remplacer le mot de passe.');
    process.exit(1);
  }
  process.exit(0);
}

import bcrypt from 'bcryptjs';
import { getUserByEmail, getUserById, registerLoginFailure, registerLoginSuccess } from './db.js';

const PERMISSIONS = {
  admin: new Set([
    'dashboard',
    'content.read', 'content.write',
    'people.read', 'people.write', 'export',
    'messages.read', 'messages.write',
    'settings.write',
    'users.read', 'users.write',
    'journal.read',
  ]),
  editor: new Set(['dashboard', 'content.read', 'content.write']),
  team_lead: new Set(['dashboard', 'content.read', 'people.read', 'people.own', 'team.own']),
  viewer: new Set(['dashboard', 'content.read']),
};

let dummyHash = null;

export async function dummyCompare(password) {
  if (!dummyHash) dummyHash = bcrypt.hashSync('not-a-real-password', 12);
  await bcrypt.compare(password, dummyHash);
}

export function publicUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    email: user.email,
    display_name: user.display_name,
    role: user.role,
    team_id: user.team_id,
    active: Number(user.active) === 1,
  };
}

export function can(user, action) {
  if (!user || !user.active) return false;
  if (user.role === 'super_admin') return true;
  return Boolean(PERMISSIONS[user.role]?.has(action));
}

export function isLocked(user) {
  if (!user?.locked_until) return false;
  return new Date(user.locked_until).getTime() > Date.now();
}

export async function authenticate(email, password) {
  const user = getUserByEmail(email);
  const hash = user?.password_hash;
  const ok = hash ? await bcrypt.compare(password, hash) : false;
  if (!hash) await dummyCompare(password);
  if (!user || !user.active || isLocked(user) || !ok) {
    if (user && user.active && !isLocked(user) && !ok) registerLoginFailure(user.id);
    return null;
  }
  registerLoginSuccess(user.id);
  return getUserById(user.id);
}

export function canEditTeam(user, team) {
  if (can(user, 'content.write')) return true;
  return Boolean(can(user, 'team.own') && team && user.team_id === team.id);
}

export function canSeeApplication(user, application, teamSlug) {
  if (can(user, 'people.write')) return true;
  if (!can(user, 'people.own') || !teamSlug) return false;
  try {
    const teams = JSON.parse(application.teams || '[]');
    return Array.isArray(teams) && teams.includes(teamSlug);
  } catch {
    return false;
  }
}

export function canTouchVolunteer(user, volunteer) {
  if (can(user, 'people.write')) return true;
  return Boolean(can(user, 'people.own') && volunteer && user.team_id && volunteer.team_id === user.team_id);
}

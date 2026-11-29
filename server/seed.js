import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { INDICATORS } from './constants.js';
import {
  countTeams,
  getSettings,
  insertActivity,
  insertAssociation,
  insertIndicator,
  insertMeal,
  insertNeed,
  insertSlot,
  insertSpaceRow,
  insertTeam,
  putSetting,
  transaction,
} from './db.js';
import { slugify } from './helpers.js';
import { activities, associations, foodNeeds, meals, needs, settings, slots, spaces, teams } from './seed-data.js';

export function seedReference() {
  const current = getSettings();
  if (current.seeded === '1') return false;
  if (countTeams() > 0) {
    putSetting('seeded', '1');
    return false;
  }
  transaction(() => {
    const teamIds = new Map();
    for (const team of teams) teamIds.set(team.slug, insertTeam(team));
    for (const space of spaces) {
      insertSpaceRow({ ...space, team_id: teamIds.get(space.team) || null });
    }
    for (const slot of slots) insertSlot(slot);
    for (const meal of meals) insertMeal(meal);
    for (const need of [...needs, ...foodNeeds]) {
      insertNeed({ ...need, slug: slugify(`${need.board}-${need.title}`) });
    }
    for (const activity of activities) {
      insertActivity({
        ...activity,
        slug: slugify(activity.title),
        team_id: teamIds.get(activity.team) || null,
      });
    }
    for (const association of associations) insertAssociation(association);
    for (const [key, label] of INDICATORS) insertIndicator(key, label);
    for (const [key, value] of Object.entries(settings)) putSetting(key, value);
  });
  return true;
}

const isDirect = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirect) {
  const created = seedReference();
  console.log(created ? 'Données de référence créées.' : 'Données de référence déjà présentes.');
}

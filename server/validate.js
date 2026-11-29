import {
  ACCEPTANCE,
  ACTIVITY_CATEGORIES,
  ACTIVITY_STATUSES,
  APPLICATION_STATUSES,
  ARTICLE_CATEGORIES,
  CONTACT_CATEGORIES,
  DOCUMENT_CATEGORIES,
  FOOD_CATEGORIES,
  MESSAGE_STATUSES,
  NEED_BOARDS,
  NEED_CATEGORIES,
  NEED_STATUSES,
  PARTNER_CATEGORIES,
  PARTNER_STATUSES,
  PRIORITIES,
  ROLES,
  SLOT_CATEGORIES,
  STOCK_STATUSES,
  VOLUNTEER_STATUSES,
} from './constants.js';
import { ICON_NAMES } from './icons.js';
import { asList, clean, flag, sanitizeUrl, slugify } from './helpers.js';

function push(errors, field, message) {
  errors.push({ field, message });
}

function codes(pairs) {
  return pairs.map((item) => item[0]);
}

function oneOf(value, allowed, fallback = '') {
  return allowed.includes(value) ? value : fallback;
}

function emailOk(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && !/[\r\n]/.test(value);
}

function phoneOk(value) {
  return !value || /^[0-9+().\s-]{6,30}$/.test(value);
}

function optionalInt(value, fallback = 0) {
  const number = Number.parseInt(String(value ?? ''), 10);
  if (Number.isNaN(number)) return fallback;
  return Math.max(0, Math.min(9999, number));
}

function nullable(value, max) {
  const text = clean(value, max);
  return text || null;
}

export function iconOr(value, fallback) {
  const name = clean(value, 40);
  return ICON_NAMES.includes(name) ? name : fallback;
}

export function parseApplication(body, teamSlugs) {
  if (clean(body.company, 200)) return { spam: true, errors: [], data: {} };
  const errors = [];
  const data = {
    last_name: clean(body.last_name, 80),
    first_name: clean(body.first_name, 80),
    email: clean(body.email, 160).toLowerCase(),
    phone: clean(body.phone, 30),
    skills: clean(body.skills, 1000),
    availability: clean(body.availability, 500),
    experience: clean(body.experience, 2000),
    message: clean(body.message, 4000),
    consent: body.consent === '1' ? 1 : 0,
    teams: asList(body.teams).map((item) => clean(item, 40)).filter((item) => teamSlugs.includes(item)).slice(0, 9),
  };
  if (!data.last_name) push(errors, 'last_name', 'Indiquez un nom.');
  if (!data.first_name) push(errors, 'first_name', 'Indiquez un prénom.');
  if (!emailOk(data.email)) push(errors, 'email', 'Indiquez un e-mail valide.');
  if (!phoneOk(data.phone)) push(errors, 'phone', 'Le téléphone contient des caractères non acceptés.');
  if (!data.consent) push(errors, 'consent', 'Le consentement est nécessaire pour enregistrer la candidature.');
  return { spam: false, errors, data };
}

export function parseMessage(body) {
  if (clean(body.company, 200)) return { spam: true, errors: [], data: {} };
  const errors = [];
  const allowed = codes(CONTACT_CATEGORIES);
  const data = {
    category: oneOf(clean(body.category, 40), allowed, ''),
    name: clean(body.name, 120),
    email: clean(body.email, 160).toLowerCase(),
    phone: clean(body.phone, 30),
    organization: clean(body.organization, 160),
    subject: clean(body.subject, 160),
    message: clean(body.message, 4000),
    consent: body.consent === '1' ? 1 : 0,
  };
  if (!data.category) push(errors, 'category', 'Choisissez une catégorie.');
  if (!data.name) push(errors, 'name', 'Indiquez votre nom.');
  if (!emailOk(data.email)) push(errors, 'email', 'Indiquez un e-mail valide.');
  if (!phoneOk(data.phone)) push(errors, 'phone', 'Le téléphone contient des caractères non acceptés.');
  if (data.message.length < 10) push(errors, 'message', 'Le message doit contenir au moins 10 caractères.');
  if (!data.consent) push(errors, 'consent', 'Le consentement est nécessaire pour enregistrer le message.');
  return { spam: false, errors, data };
}

export function parseNeed(body, { currentSlug } = {}) {
  const errors = [];
  const board = oneOf(clean(body.board, 40), codes(NEED_BOARDS), 'dispositif');
  const categoryAllowed = board === 'restauration' ? codes(FOOD_CATEGORIES) : codes(NEED_CATEGORIES);
  const data = {
    board,
    category: oneOf(clean(body.category, 40), categoryAllowed, ''),
    title: clean(body.title, 140),
    slug: slugify(clean(body.slug, 80) || clean(body.title, 140)),
    description: clean(body.description, 2000),
    quantity: nullable(body.quantity, 40),
    priority: oneOf(clean(body.priority, 20), codes(PRIORITIES), '') || null,
    status: oneOf(clean(body.status, 20), codes(NEED_STATUSES), 'en_attente'),
    contribution: clean(body.contribution, 1000),
    acceptance: oneOf(clean(body.acceptance, 20), codes(ACCEPTANCE), '') || null,
    unsuitable: clean(body.unsuitable, 500),
    stock_status: oneOf(clean(body.stock_status, 20), codes(STOCK_STATUSES), 'non_renseigne'),
    icon: iconOr(body.icon, 'dot'),
    sort_order: optionalInt(body.sort_order),
    published: flag(body, 'published'),
  };
  if (!data.category) push(errors, 'category', 'Choisissez une catégorie.');
  if (!data.title) push(errors, 'title', 'Indiquez un intitulé.');
  if (data.slug === currentSlug) data.slug = currentSlug;
  return { errors, data };
}

export function parseArticle(body) {
  const errors = [];
  const data = {
    title: clean(body.title, 180),
    slug: slugify(clean(body.slug, 80) || clean(body.title, 180)),
    excerpt: clean(body.excerpt, 300),
    content: clean(body.content, 20000),
    cover_alt: clean(body.cover_alt, 180),
    category: oneOf(clean(body.category, 40), codes(ARTICLE_CATEGORIES), 'actualites'),
    status: oneOf(clean(body.status, 20), ['draft', 'published'], 'draft'),
  };
  if (!data.title) push(errors, 'title', 'Indiquez un titre.');
  if (data.status === 'published' && data.content.length < 20) {
    push(errors, 'content', 'Un article publié doit contenir un texte.');
  }
  return { errors, data };
}

export function parseActivity(body) {
  const errors = [];
  const data = {
    title: clean(body.title, 160),
    slug: slugify(clean(body.slug, 80) || clean(body.title, 160)),
    category: oneOf(clean(body.category, 40), codes(ACTIVITY_CATEGORIES), ''),
    description: clean(body.description, 3000),
    objective: clean(body.objective, 1000),
    schedule_label: nullable(body.schedule_label, 160),
    team_id: optionalInt(body.team_id, 0) || null,
    materials: clean(body.materials, 1000),
    participants_note: clean(body.participants_note, 1000),
    status: oneOf(clean(body.status, 20), codes(ACTIVITY_STATUSES), 'envisaged'),
    sort_order: optionalInt(body.sort_order),
    published: flag(body, 'published'),
  };
  if (data.status === 'envisaged') data.schedule_label = data.schedule_label;
  if (data.status === 'programmed' && !data.schedule_label) {
    push(errors, 'schedule_label', 'Une activité programmée doit avoir une date ou un horaire.');
  }
  if (!data.category) push(errors, 'category', 'Choisissez une catégorie.');
  if (!data.title) push(errors, 'title', 'Indiquez un titre.');
  return { errors, data };
}

export function parsePartner(body) {
  const errors = [];
  const website = clean(body.website, 300);
  const data = {
    name: clean(body.name, 160),
    category: PARTNER_CATEGORIES.includes(clean(body.category, 80)) ? clean(body.category, 80) : '',
    description: clean(body.description, 1500),
    website: website ? sanitizeUrl(website) : '',
    contact: clean(body.contact, 160),
    logo_authorized: flag(body, 'logo_authorized'),
    status: oneOf(clean(body.status, 20), codes(PARTNER_STATUSES), 'en_attente'),
    published: flag(body, 'published'),
    sort_order: optionalInt(body.sort_order),
  };
  if (!data.name) push(errors, 'name', 'Indiquez le nom du partenaire.');
  if (!data.category) push(errors, 'category', 'Choisissez une catégorie.');
  if (website && !data.website) push(errors, 'website', 'Le lien doit commencer par http:// ou https://.');
  if (data.published && data.logo_authorized === 0) {
    // Logo may be absent. Authorization is only required to display a logo, not to publish a name.
  }
  return { errors, data };
}

export function parseTeam(body, { allowStructure }) {
  const errors = [];
  const data = {
    name: clean(body.name, 80),
    slug: slugify(clean(body.slug, 80) || clean(body.name, 80)),
    position: optionalInt(body.position, 1),
    role_summary: clean(body.role_summary, 240),
    missions: clean(body.missions, 3000),
    human_needs: clean(body.human_needs, 1000),
    skills: clean(body.skills, 1000),
    materials: clean(body.materials, 1000),
    manager_name: nullable(body.manager_name, 120),
    icon: iconOr(body.icon, 'users'),
    published: flag(body, 'published'),
  };
  if (!allowStructure) {
    delete data.slug;
    delete data.position;
    delete data.name;
    delete data.published;
    delete data.icon;
  }
  if (allowStructure && !data.name) push(errors, 'name', "Indiquez le nom de l'équipe.");
  if (!data.role_summary) push(errors, 'role_summary', "Indiquez le rôle de l'équipe.");
  return { errors, data };
}

export function parseSpace(body) {
  const errors = [];
  const data = {
    name: clean(body.name, 80),
    slug: slugify(clean(body.slug, 80) || clean(body.name, 80)),
    position: optionalInt(body.position, 1),
    short_function: clean(body.short_function, 240),
    objectives: clean(body.objectives, 3000),
    organization: clean(body.organization, 3000),
    materials: clean(body.materials, 2000),
    specific_needs: clean(body.specific_needs, 2000),
    team_id: optionalInt(body.team_id, 0) || null,
    icon: iconOr(body.icon, 'dot'),
    published: flag(body, 'published'),
  };
  if (!data.name) push(errors, 'name', "Indiquez le nom de l'espace.");
  if (!data.short_function) push(errors, 'short_function', 'Indiquez la fonction de l\'espace.');
  return { errors, data };
}

export function parseSlot(body) {
  const errors = [];
  const data = {
    time_label: clean(body.time_label, 40),
    title: clean(body.title, 140),
    category: oneOf(clean(body.category, 40), codes(SLOT_CATEGORIES), ''),
    description: clean(body.description, 1000),
    icon: iconOr(body.icon, 'clipboard'),
    sort_order: optionalInt(body.sort_order),
    published: flag(body, 'published'),
  };
  if (!data.time_label) push(errors, 'time_label', "Indiquez l'heure.");
  if (!data.title) push(errors, 'title', 'Indiquez un intitulé.');
  if (!data.category) push(errors, 'category', 'Choisissez une catégorie.');
  return { errors, data };
}

export function parseMeal(body) {
  const errors = [];
  const data = {
    time_label: clean(body.time_label, 40),
    name: clean(body.name, 140),
    icon: iconOr(body.icon, 'cloche'),
    note: clean(body.note, 400),
    sort_order: optionalInt(body.sort_order),
    published: flag(body, 'published'),
  };
  if (!data.time_label) push(errors, 'time_label', "Indiquez l'horaire.");
  if (!data.name) push(errors, 'name', 'Indiquez le repas.');
  return { errors, data };
}

export function parseVolunteer(body) {
  const errors = [];
  const data = {
    last_name: clean(body.last_name, 80),
    first_name: clean(body.first_name, 80),
    email: clean(body.email, 160).toLowerCase(),
    phone: clean(body.phone, 30),
    skills: clean(body.skills, 1000),
    availability: clean(body.availability, 500),
    team_id: optionalInt(body.team_id, 0) || null,
    status: oneOf(clean(body.status, 20), codes(VOLUNTEER_STATUSES), 'actif'),
    notes: clean(body.notes, 2000),
  };
  if (!data.last_name) push(errors, 'last_name', 'Indiquez un nom.');
  if (!data.first_name) push(errors, 'first_name', 'Indiquez un prénom.');
  if (!emailOk(data.email)) push(errors, 'email', 'Indiquez un e-mail valide.');
  if (!phoneOk(data.phone)) push(errors, 'phone', 'Le téléphone contient des caractères non acceptés.');
  return { errors, data };
}

export function parseApplicationUpdate(body) {
  return {
    status: oneOf(clean(body.status, 20), codes(APPLICATION_STATUSES), 'nouvelle'),
    internal_notes: clean(body.internal_notes, 3000),
  };
}

export function parseAssociation(body) {
  const errors = [];
  const website = clean(body.website, 300);
  const facebook = clean(body.facebook, 300);
  const instagram = clean(body.instagram, 300);
  const autre = clean(body.autre, 300);
  const data = {
    name: clean(body.name, 120),
    presentation: clean(body.presentation, 4000),
    missions: clean(body.missions, 3000),
    website: website ? sanitizeUrl(website) : '',
    socials: JSON.stringify({
      facebook: facebook ? sanitizeUrl(facebook) : '',
      instagram: instagram ? sanitizeUrl(instagram) : '',
      autre: autre ? sanitizeUrl(autre) : '',
    }),
    photo_alt: clean(body.photo_alt, 180),
  };
  if (!data.name) push(errors, 'name', "Le nom de l'association est requis.");
  if (website && !data.website) push(errors, 'website', 'Le site doit commencer par http:// ou https://.');
  if (facebook && !JSON.parse(data.socials).facebook) push(errors, 'facebook', 'Lien Facebook invalide.');
  if (instagram && !JSON.parse(data.socials).instagram) push(errors, 'instagram', 'Lien Instagram invalide.');
  if (autre && !JSON.parse(data.socials).autre) push(errors, 'autre', 'Lien invalide.');
  return { errors, data };
}

export function parseUser(body, { actor, current } = {}) {
  const errors = [];
  const allowedRoles = codes(ROLES).filter((role) => role !== 'super_admin' || actor?.role === 'super_admin');
  let role = oneOf(clean(body.role, 40), allowedRoles, '');
  if (current?.role === 'super_admin' && actor?.role !== 'super_admin') role = 'super_admin';
  const data = {
    email: clean(body.email, 160).toLowerCase(),
    display_name: clean(body.display_name, 120),
    role,
    team_id: optionalInt(body.team_id, 0) || null,
    active: flag(body, 'active'),
    password: String(body.password || ''),
  };
  if (!data.display_name) push(errors, 'display_name', 'Indiquez un nom affiché.');
  if (!emailOk(data.email)) push(errors, 'email', 'Indiquez un e-mail valide.');
  if (!data.role) push(errors, 'role', 'Choisissez un rôle autorisé.');
  if (data.role === 'team_lead' && !data.team_id) push(errors, 'team_id', "Un responsable d'équipe doit être rattaché à une équipe.");
  if (data.password && data.password.length < 12) push(errors, 'password', 'Le mot de passe doit contenir au moins 12 caractères.');
  if (!current && data.password.length < 12) push(errors, 'password', 'Le mot de passe initial doit contenir au moins 12 caractères.');
  return { errors, data };
}

export function parseDocument(body) {
  const errors = [];
  const data = {
    title: clean(body.title, 180),
    category: oneOf(clean(body.category, 40), codes(DOCUMENT_CATEGORIES), 'autre'),
    description: clean(body.description, 1000),
    published: flag(body, 'published'),
  };
  if (!data.title) push(errors, 'title', 'Indiquez un titre.');
  return { errors, data };
}

export function parseSettings(body) {
  const errors = [];
  const phase = clean(body.project_phase, 20) === 'ouvert' ? 'ouvert' : 'developpement';
  if (phase === 'ouvert' && body.confirm_open !== '1') {
    push(errors, 'confirm_open', "Cochez la confirmation : l'accueil doit être réellement ouvert.");
  }
  const linkFields = ['banner_link', 'social_facebook', 'social_instagram', 'social_linkedin', 'social_youtube'];
  const data = {
    banner_enabled: flag(body, 'banner_enabled') ? '1' : '0',
    banner_text: clean(body.banner_text, 300),
    banner_link: '',
    project_phase: phase,
    status_line: clean(body.status_line, 240),
    contact_email: clean(body.contact_email, 160).toLowerCase(),
    contact_phone: clean(body.contact_phone, 40),
    contact_address: clean(body.contact_address, 300),
    social_facebook: '',
    social_instagram: '',
    social_linkedin: '',
    social_youtube: '',
    hero_image_alt: clean(body.hero_image_alt, 180),
    legal_editor: clean(body.legal_editor, 240),
    legal_host: clean(body.legal_host, 240),
    legal_director: clean(body.legal_director, 240),
    legal_siret: clean(body.legal_siret, 40),
    privacy_email: clean(body.privacy_email, 160).toLowerCase(),
    food_info: clean(body.food_info, 4000),
    vestiaire_deposit: clean(body.vestiaire_deposit, 2000),
    vestiaire_refused: clean(body.vestiaire_refused, 2000),
  };
  for (const key of linkFields) {
    const raw = clean(body[key], 300);
    if (!raw) continue;
    const safe = sanitizeUrl(raw);
    if (!safe) push(errors, key, 'Lien invalide.');
    else data[key] = safe;
  }
  if (data.contact_email && !emailOk(data.contact_email)) push(errors, 'contact_email', 'E-mail de contact invalide.');
  if (data.privacy_email && !emailOk(data.privacy_email)) push(errors, 'privacy_email', 'E-mail confidentialité invalide.');
  if (data.contact_phone && !phoneOk(data.contact_phone)) push(errors, 'contact_phone', 'Téléphone invalide.');
  return { errors, data };
}

export function parseIndicator(value) {
  const text = clean(value, 40);
  return text || null;
}

export function parseMessageStatus(value) {
  return oneOf(clean(value, 20), codes(MESSAGE_STATUSES), 'nouvelle');
}

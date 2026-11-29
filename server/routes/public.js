import path from 'node:path';
import { Router } from 'express';
import { config } from '../config.js';
import {
  ACCEPTANCE,
  ACTIVITY_CATEGORIES,
  ARTICLE_CATEGORIES,
  CONTACT_CATEGORIES,
  DAY_NOTE,
  DOCUMENT_CATEGORIES,
  FOOD_CATEGORIES,
  FOOTER_TAGLINE,
  HERO_TEXT,
  INDICATORS,
  NEED_CATEGORIES,
  NEED_STATUSES,
  OBJECTIVES,
  PARTNER_CATEGORIES,
  PORTERS_TEXT,
  PRIORITIES,
  SIGNATURE,
  SLOT_CATEGORIES,
  STOCK_STATUSES,
  VALUES,
} from '../constants.js';
import {
  fileVisibility,
  getActivity,
  getArticle,
  getNeed,
  getSpace,
  getTeam,
  latestDocument,
  listActivities,
  listArticles,
  listAssociations,
  listDocuments,
  listIndicators,
  listMeals,
  listMedia,
  listNeeds,
  listPartners,
  listSlots,
  listSpaces,
  listTeams,
} from '../db.js';
import { clean, escapeHtml, sanitizeUrl } from '../helpers.js';
import { can } from '../auth.js';
import { notFound, render } from '../http.js';

export const publicRouter = Router();

function socialsOf(association) {
  try {
    const value = JSON.parse(association.socials || '{}');
    return {
      facebook: sanitizeUrl(value.facebook || ''),
      instagram: sanitizeUrl(value.instagram || ''),
      autre: sanitizeUrl(value.autre || ''),
    };
  } catch {
    return { facebook: '', instagram: '', autre: '' };
  }
}

function withSocials(list) {
  return list.map((item) => ({ ...item, links: socialsOf(item), websiteSafe: sanitizeUrl(item.website) }));
}

function indicatorMap() {
  return Object.fromEntries(listIndicators().map((item) => [item.key, item]));
}

function groups(list, categories, field = 'category') {
  return categories
    .map((category) => {
      const code = Array.isArray(category) ? category[0] : category;
      const label = Array.isArray(category) ? category[1] : category;
      return { code, label, items: list.filter((item) => item[field] === code || item[field] === label) };
    })
    .filter((group) => group.items.length);
}

export function homeView(extra = {}) {
  const urgent = listNeeds({ board: 'dispositif', published: true }).filter((item) => item.status === 'urgent');
  const identified = listNeeds({ board: 'dispositif', published: true });
  return {
    title: "HOSPITALI'13 — Accueillir, protéger, accompagner à Marseille",
    description: "HOSPITALI'13 est un projet solidaire marseillais en développement, porté par ESPOIR JEUNE13 et TEAM N'JOY : un accueil digne, sécurisé et humain. Aucun service n'est ouvert.",
    heroText: HERO_TEXT,
    portersText: PORTERS_TEXT,
    signature: SIGNATURE,
    footerTagline: FOOTER_TAGLINE,
    spaces: listSpaces({ published: true }),
    slots: listSlots({ published: true }),
    teams: listTeams({ published: true }),
    articles: listArticles({ status: 'published', limit: 3 }),
    homeNeeds: (urgent.length ? urgent : identified).slice(0, 4),
    needsMode: urgent.length ? 'urgent' : 'identified',
    associations: withSocials(listAssociations()),
    partners: listPartners({ published: true }),
    indicators: indicatorMap(),
    contactCategories: CONTACT_CATEGORIES,
    form: {},
    errors: [],
    ...extra,
  };
}

publicRouter.get('/', (req, res, next) => {
  render(res, 'pages/home', homeView()).catch(next);
});

publicRouter.get('/projet', (req, res, next) => {
  const crumbs = [{ href: '/', label: 'Accueil' }, { href: '/projet', label: 'Le projet' }];
  render(res, 'pages/projet', {
    title: "Le projet — HOSPITALI'13 Marseille",
    description: "Pourquoi HOSPITALI'13, le constat, les personnes concernées, les objectifs, les valeurs et le fonctionnement prévisionnel du dispositif solidaire à Marseille.",
    crumbs,
    values: VALUES,
    objectives: OBJECTIVES,
    associations: withSocials(listAssociations()),
    dossier: latestDocument('dossier'),
    signature: SIGNATURE,
  }).catch(next);
});

publicRouter.get('/espaces', (req, res, next) => {
  const crumbs = [{ href: '/', label: 'Accueil' }, { href: '/espaces', label: 'Les espaces' }];
  render(res, 'pages/espaces', {
    title: "Les 10 espaces prévisionnels — HOSPITALI'13",
    description: "Dix espaces complémentaires prévus par HOSPITALI'13 à Marseille : accueil, hygiène, hébergement séparé, vestiaire, restauration, repos, santé, solidarité et stockage.",
    crumbs,
    spaces: listSpaces({ published: true }),
  }).catch(next);
});

publicRouter.get('/espaces/:slug', (req, res, next) => {
  const space = getSpace(req.params.slug);
  if (!space || !space.published) return notFound(req, res);
  const spaces = listSpaces({ published: true });
  const index = spaces.findIndex((item) => item.id === space.id);
  const crumbs = [
    { href: '/', label: 'Accueil' },
    { href: '/espaces', label: 'Les espaces' },
    { href: `/espaces/${space.slug}`, label: space.name },
  ];
  render(res, 'pages/espace', {
    title: `${space.name} — espace prévisionnel HOSPITALI'13`,
    description: `${space.name} : ${space.short_function} Espace prévisionnel du projet solidaire HOSPITALI'13 à Marseille. Aucun accueil n'est ouvert.`,
    crumbs,
    space,
    gallery: listMedia('space', space.id),
    previous: index > 0 ? spaces[index - 1] : null,
    next: index >= 0 && index < spaces.length - 1 ? spaces[index + 1] : null,
  }).catch(next);
});

publicRouter.get('/journee', (req, res, next) => {
  const crumbs = [{ href: '/', label: 'Accueil' }, { href: '/journee', label: 'Une journée type' }];
  render(res, 'pages/journee', {
    title: "Une journée à HOSPITALI'13 — horaire prévisionnel",
    description: "Journée type prévisionnelle d'HOSPITALI'13 à Marseille, de la prise de poste à la surveillance de nuit, et tableau séparé des repas.",
    crumbs,
    slots: listSlots({ published: true }),
    meals: listMeals({ published: true }),
    categories: SLOT_CATEGORIES,
    dayNote: DAY_NOTE,
  }).catch(next);
});

publicRouter.get('/equipes', (req, res, next) => {
  const crumbs = [{ href: '/', label: 'Accueil' }, { href: '/equipes', label: 'Les équipes' }];
  render(res, 'pages/equipes', {
    title: "Les 9 équipes prévues — HOSPITALI'13",
    description: "Neuf équipes opérationnelles prévues pour HOSPITALI'13 : accueil, hygiène, hébergement, restauration, vestiaire, santé, accompagnement, logistique et coordination.",
    crumbs,
    teams: listTeams({ published: true }),
  }).catch(next);
});

publicRouter.get('/equipes/:slug', (req, res, next) => {
  const team = getTeam(req.params.slug);
  if (!team || !team.published) return notFound(req, res);
  const teams = listTeams({ published: true });
  const index = teams.findIndex((item) => item.id === team.id);
  const crumbs = [
    { href: '/', label: 'Accueil' },
    { href: '/equipes', label: 'Les équipes' },
    { href: `/equipes/${team.slug}`, label: team.name },
  ];
  render(res, 'pages/equipe', {
    title: `Équipe ${team.name} — HOSPITALI'13`,
    description: `Équipe ${team.name} : ${team.role_summary} Fiche prévisionnelle, missions et compétences recherchées. Responsable affiché seulement s'il est désigné.`,
    crumbs,
    team,
    previous: index > 0 ? teams[index - 1] : null,
    next: index >= 0 && index < teams.length - 1 ? teams[index + 1] : null,
  }).catch(next);
});

publicRouter.get('/restauration', (req, res, next) => {
  const crumbs = [{ href: '/', label: 'Accueil' }, { href: '/restauration', label: 'Restauration' }];
  const needs = listNeeds({ board: 'restauration', published: true });
  render(res, 'pages/restauration', {
    title: "Restauration solidaire prévisionnelle — HOSPITALI'13",
    description: "Horaires prévisionnels des repas d'HOSPITALI'13 et besoins alimentaires. Aucun repas n'est servi tant que le projet n'est pas ouvert.",
    crumbs,
    meals: listMeals({ published: true }),
    groups: groups(needs, FOOD_CATEGORIES),
    statuses: NEED_STATUSES,
  }).catch(next);
});

publicRouter.get('/vestiaire', (req, res, next) => {
  const crumbs = [{ href: '/', label: 'Accueil' }, { href: '/vestiaire', label: 'Vestiaire solidaire' }];
  render(res, 'pages/vestiaire', {
    title: "Vestiaire solidaire — HOSPITALI'13 Marseille",
    description: "Liste officielle du vestiaire solidaire d'HOSPITALI'13 : vêtements, chaussures, sous-vêtements neufs et accessoires. Stocks non inventés.",
    crumbs,
    items: listNeeds({ board: 'dispositif', category: 'vestimentaire', published: true }),
    acceptance: ACCEPTANCE,
    stocks: STOCK_STATUSES,
    priorities: PRIORITIES,
    statuses: NEED_STATUSES,
  }).catch(next);
});

publicRouter.get('/ateliers', (req, res, next) => {
  const crumbs = [{ href: '/', label: 'Accueil' }, { href: '/ateliers', label: 'Ateliers et accompagnement' }];
  const activities = listActivities({ published: true });
  render(res, 'pages/ateliers', {
    title: "Ateliers et accompagnement — HOSPITALI'13",
    description: "Ateliers envisagés et activités programmées d'HOSPITALI'13 : création, discussions, droits, numérique et lien social. L'aide proposée est une orientation.",
    crumbs,
    categories: ACTIVITY_CATEGORIES,
    envisaged: activities.filter((item) => item.status === 'envisaged'),
    programmed: activities.filter((item) => item.status === 'programmed'),
  }).catch(next);
});

publicRouter.get('/ateliers/:slug', (req, res, next) => {
  const activity = getActivity(req.params.slug);
  if (!activity || !activity.published) return notFound(req, res);
  const crumbs = [
    { href: '/', label: 'Accueil' },
    { href: '/ateliers', label: 'Ateliers et accompagnement' },
    { href: `/ateliers/${activity.slug}`, label: activity.title },
  ];
  render(res, 'pages/atelier', {
    title: `${activity.title} — HOSPITALI'13`,
    description: `${activity.title}, activité ${activity.status === 'programmed' ? 'programmée' : 'envisagée'} dans le projet HOSPITALI'13 à Marseille.`,
    crumbs,
    activity,
    categories: ACTIVITY_CATEGORIES,
  }).catch(next);
});

publicRouter.get('/partenaires', (req, res, next) => {
  const crumbs = [{ href: '/', label: 'Accueil' }, { href: '/partenaires', label: 'Associations et partenaires' }];
  const partners = listPartners({ published: true }).map((item) => ({
    ...item,
    websiteSafe: sanitizeUrl(item.website),
  }));
  render(res, 'pages/partenaires', {
    title: "Associations et partenaires — HOSPITALI'13",
    description: "ESPOIR JEUNE13 et TEAM N'JOY portent HOSPITALI'13. Les partenaires ne sont affichés qu'après confirmation, et leur logo seulement avec autorisation.",
    crumbs,
    associations: withSocials(listAssociations()),
    groups: groups(partners, PARTNER_CATEGORIES),
  }).catch(next);
});

publicRouter.get('/actualites', (req, res, next) => {
  const crumbs = [{ href: '/', label: 'Accueil' }, { href: '/actualites', label: 'Actualités' }];
  render(res, 'pages/actualites', {
    title: "Actualités — HOSPITALI'13",
    description: "Actualités, annonces, événements et appels aux bénévoles du projet solidaire HOSPITALI'13 à Marseille.",
    crumbs,
    articles: listArticles({ status: 'published' }),
    categories: ARTICLE_CATEGORIES,
  }).catch(next);
});

publicRouter.get('/actualites/:slug', (req, res, next) => {
  const article = getArticle(req.params.slug);
  if (!article || article.status !== 'published') return notFound(req, res);
  const crumbs = [
    { href: '/', label: 'Accueil' },
    { href: '/actualites', label: 'Actualités' },
    { href: `/actualites/${article.slug}`, label: article.title },
  ];
  render(res, 'pages/article', {
    title: `${article.title} — HOSPITALI'13`,
    description: article.excerpt || `Actualité du projet solidaire HOSPITALI'13 à Marseille.`,
    crumbs,
    article,
    categories: ARTICLE_CATEGORIES,
    ogImage: article.cover_path ? `${config.baseUrl}/medias/${article.cover_path}` : '',
  }).catch(next);
});

publicRouter.get('/besoins', (req, res, next) => {
  const crumbs = [{ href: '/', label: 'Accueil' }, { href: '/besoins', label: 'Nos besoins' }];
  const needs = listNeeds({ board: 'dispositif', published: true });
  render(res, 'pages/besoins', {
    title: "Nos besoins — HOSPITALI'13",
    description: "Besoins matériels, alimentaires, vestimentaires et humains d'HOSPITALI'13. Quantités et priorités affichées seulement lorsqu'elles sont confirmées.",
    crumbs,
    groups: groups(needs, NEED_CATEGORIES),
    statuses: NEED_STATUSES,
  }).catch(next);
});

publicRouter.get('/besoins/:slug', (req, res, next) => {
  const need = getNeed(req.params.slug);
  if (!need || !need.published || need.board !== 'dispositif') return notFound(req, res);
  const category = NEED_CATEGORIES.find((item) => item[0] === need.category);
  const crumbs = [
    { href: '/', label: 'Accueil' },
    { href: '/besoins', label: 'Nos besoins' },
    { href: `/besoins/${need.slug}`, label: need.title },
  ];
  render(res, 'pages/besoin', {
    title: `${need.title} — besoin HOSPITALI'13`,
    description: `Besoin « ${need.title} » du projet HOSPITALI'13. Quantité non affichée si elle n'est pas confirmée.`,
    crumbs,
    need,
    categoryLabel: category ? category[1] : need.category,
    statuses: NEED_STATUSES,
    priorities: PRIORITIES,
    acceptance: ACCEPTANCE,
    stocks: STOCK_STATUSES,
  }).catch(next);
});

publicRouter.get('/rejoindre', (req, res, next) => {
  const teams = listTeams({ published: true });
  const requested = clean(req.query.equipe, 40);
  const crumbs = [{ href: '/', label: 'Accueil' }, { href: '/rejoindre', label: 'Nous rejoindre' }];
  render(res, 'pages/rejoindre', {
    title: "Devenir bénévole — HOSPITALI'13 Marseille",
    description: "Rejoindre une des neuf équipes prévues d'HOSPITALI'13 à Marseille. La candidature est étudiée ; elle ne vaut pas acceptation.",
    crumbs,
    teams,
    form: { teams: teams.some((team) => team.slug === requested) ? [requested] : [] },
    errors: [],
    charte: latestDocument('charte'),
  }).catch(next);
});

publicRouter.get('/soutenir', (req, res, next) => {
  const crumbs = [{ href: '/', label: 'Accueil' }, { href: '/soutenir', label: 'Soutenir le projet' }];
  render(res, 'pages/soutenir', {
    title: "Soutenir HOSPITALI'13 — dons et partenariats",
    description: "Soutenir HOSPITALI'13 par un don matériel, alimentaire, un mécénat ou un partenariat. Le paiement en ligne n'est pas ouvert.",
    crumbs,
  }).catch(next);
});

publicRouter.get('/transparence', (req, res, next) => {
  const crumbs = [{ href: '/', label: 'Accueil' }, { href: '/transparence', label: 'Bilan et transparence' }];
  const documents = listDocuments({ published: true });
  render(res, 'pages/transparence', {
    title: "Bilan et transparence — HOSPITALI'13",
    description: "Indicateurs et documents d'HOSPITALI'13. Les résultats chiffrés restent « à venir » tant qu'ils ne sont pas constatés et publiés.",
    crumbs,
    indicators: listIndicators(),
    indicatorOrder: INDICATORS,
    groups: groups(documents, DOCUMENT_CATEGORIES),
  }).catch(next);
});

publicRouter.get('/contact', (req, res, next) => {
  const allowed = CONTACT_CATEGORIES.map((item) => item[0]);
  const category = allowed.includes(req.query.categorie) ? req.query.categorie : '';
  const crumbs = [{ href: '/', label: 'Accueil' }, { href: '/contact', label: 'Contact' }];
  render(res, 'pages/contact', {
    title: "Contact — HOSPITALI'13",
    description: "Contacter le projet HOSPITALI'13 à Marseille : information, partenariat, bénévolat, dons, presse ou institutions.",
    crumbs,
    contactCategories: CONTACT_CATEGORIES,
    associations: withSocials(listAssociations()),
    form: { category, subject: clean(req.query.sujet, 160) },
    errors: [],
  }).catch(next);
});

publicRouter.get('/confidentialite', (req, res, next) => {
  const crumbs = [{ href: '/', label: 'Accueil' }, { href: '/confidentialite', label: 'Politique de confidentialité' }];
  render(res, 'pages/confidentialite', {
    title: "Politique de confidentialité — HOSPITALI'13",
    description: "Données collectées par le site HOSPITALI'13, durées de conservation, droits d'accès et de suppression, sécurité des formulaires.",
    crumbs,
  }).catch(next);
});

publicRouter.get('/mentions-legales', (req, res, next) => {
  const crumbs = [{ href: '/', label: 'Accueil' }, { href: '/mentions-legales', label: 'Mentions légales' }];
  render(res, 'pages/mentions-legales', {
    title: "Mentions légales — HOSPITALI'13",
    description: "Mentions légales du site HOSPITALI'13, projet porté par ESPOIR JEUNE13 et TEAM N'JOY. Éléments non confirmés indiqués comme à venir.",
    crumbs,
    associations: listAssociations(),
  }).catch(next);
});

publicRouter.get('/sitemap.xml', (req, res) => {
  const urls = [
    '/', '/projet', '/espaces', '/journee', '/equipes', '/restauration', '/vestiaire', '/ateliers',
    '/partenaires', '/actualites', '/besoins', '/rejoindre', '/soutenir', '/transparence', '/contact',
    '/confidentialite', '/mentions-legales',
  ];
  for (const space of listSpaces({ published: true })) urls.push(`/espaces/${space.slug}`);
  for (const team of listTeams({ published: true })) urls.push(`/equipes/${team.slug}`);
  for (const activity of listActivities({ published: true })) urls.push(`/ateliers/${activity.slug}`);
  for (const need of listNeeds({ board: 'dispositif', published: true })) urls.push(`/besoins/${need.slug}`);
  for (const article of listArticles({ status: 'published' })) urls.push(`/actualites/${article.slug}`);
  const body = urls.map((url) => `<url><loc>${escapeHtml(`${config.baseUrl}${url}`)}</loc></url>`).join('');
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${body}</urlset>`);
});

publicRouter.get('/robots.txt', (req, res) => {
  res.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /admin\nSitemap: ${config.baseUrl}/sitemap.xml\n`);
});

publicRouter.get('/medias/:name', (req, res, next) => {
  const name = path.basename(req.params.name);
  const visibility = fileVisibility(name);
  if (visibility === 'deny') return notFound(req, res);
  if (visibility === 'private' && !can(res.locals.user, 'content.read')) return notFound(req, res);
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Content-Security-Policy', "default-src 'none'; sandbox");
  res.set('Cache-Control', visibility === 'public' ? 'public, max-age=86400' : 'private, no-store');
  return res.sendFile(name, { root: config.uploadDir, dotfiles: 'deny' }, (error) => {
    if (error && !res.headersSent) notFound(req, res).catch(next);
  });
});

publicRouter.get('/journee-type', (req, res) => res.redirect(301, '/journee'));
publicRouter.get('/politique-de-confidentialite', (req, res) => res.redirect(301, '/confidentialite'));
publicRouter.get('/accueil', (req, res) => res.redirect(301, '/'));

import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { can, canEditTeam, canSeeApplication, canTouchVolunteer, authenticate } from '../auth.js';
import { backupTo } from '../backup.js';
import { config } from '../config.js';
import {
  ACCEPTANCE,
  ACTIVITY_CATEGORIES,
  ACTIVITY_STATUSES,
  APPLICATION_STATUSES,
  ARTICLE_CATEGORIES,
  DOCUMENT_CATEGORIES,
  FOOD_CATEGORIES,
  INDICATORS,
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
} from '../constants.js';
import {
  addAudit,
  addMedia,
  countActiveSuperAdmins,
  countUsers,
  dashboardCounts,
  deleteActivity,
  deleteApplication,
  deleteArticle,
  deleteDocument,
  deleteMeal,
  deleteMedia,
  deleteMessage,
  deleteNeed,
  deletePartner,
  deleteSlot,
  deleteVolunteer,
  getActivityById,
  getApplication,
  getArticleById,
  getAssociation,
  getDocument,
  getMeal,
  getMedia,
  getMessage,
  getNeedById,
  getPartner,
  getSlot,
  getSpaceById,
  getTeamById,
  getUserByEmail,
  getUserById,
  getVolunteer,
  getVolunteerByApplication,
  insertActivity,
  insertArticle,
  insertDocument,
  insertMeal,
  insertNeed,
  insertPartner,
  insertSlot,
  insertVolunteer,
  listActivities,
  listApplications,
  listArticles,
  listAssociations,
  listAudit,
  listDocuments,
  listIndicators,
  listMeals,
  listMedia,
  listMessages,
  listNeeds,
  listNotifications,
  listPartners,
  listSlots,
  listSpaces,
  listTeams,
  listUsers,
  listVolunteers,
  mailIsConfigured,
  saveSettings,
  setIndicator,
  slugTaken,
  updateActivity,
  updateApplication,
  updateArticle,
  updateAssociation,
  updateDocument,
  updateMeal,
  updateMessage,
  updateNeed,
  updatePartner,
  updateSlot,
  updateSpace,
  updateTeam,
  updateUser,
  updateVolunteer,
  insertUser,
} from '../db.js';
import { clean, csvCell, excerptFrom, label, nowIso, parseTeams } from '../helpers.js';
import { ICON_NAMES } from '../icons.js';
import { loginLimiter } from '../limits.js';
import { deny, flash, render, requirePerm, wantsJson } from '../http.js';
import { assertMagic, safeOriginalName, unlinkIfOrphan, upload, uploadError } from '../upload.js';
import {
  parseActivity,
  parseApplicationUpdate,
  parseArticle,
  parseAssociation,
  parseDocument,
  parseIndicator,
  parseMeal,
  parseMessageStatus,
  parseNeed,
  parsePartner,
  parseSettings,
  parseSlot,
  parseSpace,
  parseTeam,
  parseUser,
  parseVolunteer,
} from '../validate.js';

export const adminRouter = Router();

function adminPage(res, view, data) {
  return render(res, `admin/${view}`, data, 'layouts/admin');
}

function numericId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function withFiles(fields, fallback, handler) {
  return (req, res, next) => {
    upload.fields(fields)(req, res, async (error) => {
      try {
        if (error) {
          flash(req, 'err', uploadError(error));
          return res.redirect(fallback);
        }
        const { assertCsrf } = await import('../http.js');
        if (!assertCsrf(req, res)) return undefined;
        try {
          for (const list of Object.values(req.files || {})) {
            for (const file of list) assertMagic(file);
          }
        } catch (magicError) {
          for (const list of Object.values(req.files || {})) {
            for (const file of list) fs.unlink(file.path, () => {});
          }
          flash(req, 'err', magicError.publicMessage || 'Fichier refusé.');
          return res.redirect(fallback);
        }
        return await handler(req, res, next);
      } catch (failure) {
        return next(failure);
      }
    });
  };
}

function slugError(table, slug, id) {
  if (!slugTaken(table, slug, id || 0)) return [];
  return [{ field: 'slug', message: "Cet identifiant d'URL est déjà utilisé." }];
}

function teamOf(user) {
  return user?.team_id ? getTeamById(user.team_id) : null;
}

function applicationsFor(user) {
  const rows = listApplications();
  if (can(user, 'people.write')) return rows;
  const team = teamOf(user);
  if (!can(user, 'people.own') || !team) return [];
  return rows.filter((item) => canSeeApplication(user, item, team.slug));
}

function volunteersFor(user) {
  const rows = listVolunteers();
  if (can(user, 'people.write')) return rows;
  if (!can(user, 'people.own')) return [];
  return rows.filter((item) => item.team_id === user.team_id);
}

adminRouter.get('/connexion', (req, res, next) => {
  if (res.locals.user) return res.redirect('/admin');
  render(res, 'admin/login', {
    title: "Connexion — administration HOSPITALI'13",
    description: "Connexion à l'administration d'HOSPITALI'13.",
    noUsers: countUsers() === 0,
    error: null,
    email: '',
  }, 'layouts/auth').catch(next);
});

adminRouter.post('/connexion', loginLimiter, async (req, res, next) => {
  try {
    const email = clean(req.body.email, 160).toLowerCase();
    const user = await authenticate(email, String(req.body.password || ''));
    if (!user) {
      res.status(401);
      return render(res, 'admin/login', {
        title: "Connexion — administration HOSPITALI'13",
        description: "Connexion à l'administration d'HOSPITALI'13.",
        noUsers: countUsers() === 0,
        error: 'Connexion impossible. Vérifiez vos identifiants ou réessayez plus tard.',
        email,
      }, 'layouts/auth');
    }
    return req.session.regenerate((error) => {
      if (error) return next(error);
      req.session.userId = user.id;
      req.session.csrf = crypto.randomBytes(32).toString('hex');
      addAudit(user.id, 'connexion', 'user', user.id);
      return req.session.save(() => res.redirect('/admin'));
    });
  } catch (error) {
    return next(error);
  }
});

adminRouter.use((req, res, next) => {
  if (!res.locals.user) {
    if (wantsJson(req)) return res.status(401).json({ error: 'Authentification requise' });
    if (req.method === 'GET' || req.method === 'HEAD') return res.redirect('/admin/connexion');
    res.status(401);
    return render(res, 'pages/erreur', {
      title: "Authentification requise — HOSPITALI'13",
      description: 'Authentification requise.',
      kicker: 'Administration',
      heading: 'Authentification requise',
      message: 'Connectez-vous pour accéder à cette action.',
    });
  }
  return next();
});

adminRouter.post('/deconnexion', (req, res) => {
  const userId = res.locals.user.id;
  addAudit(userId, 'deconnexion', 'user', userId);
  req.session.destroy(() => {
    res.clearCookie(config.sessionName, { path: '/', httpOnly: true, sameSite: 'lax', secure: config.cookieSecure });
    res.redirect('/admin/connexion');
  });
});

adminRouter.get('/', (req, res, next) => {
  const user = res.locals.user;
  adminPage(res, 'dashboard', {
    title: 'Tableau de bord',
    counts: dashboardCounts(),
    notifications: can(user, 'people.write') || can(user, 'messages.read') ? listNotifications(6) : [],
    applications: can(user, 'people.read') ? applicationsFor(user).slice(0, 6) : null,
    messages: can(user, 'messages.read') ? listMessages().slice(0, 6) : null,
    mailReady: mailIsConfigured(),
    statuses: APPLICATION_STATUSES,
  }).catch(next);
});

adminRouter.get('/candidatures', requirePerm('people.read'), (req, res, next) => {
  adminPage(res, 'applications', {
    title: 'Candidatures',
    rows: applicationsFor(res.locals.user),
    statuses: APPLICATION_STATUSES,
    teams: listTeams(),
  }).catch(next);
});

adminRouter.get('/candidatures/:id', requirePerm('people.read'), (req, res, next) => {
  const id = numericId(req.params.id);
  const application = id && getApplication(id);
  const team = teamOf(res.locals.user);
  if (!application || application.status === 'spam' || !canSeeApplication(res.locals.user, application, team?.slug)) {
    return deny(req, res);
  }
  adminPage(res, 'application', {
    title: `Candidature ${application.first_name} ${application.last_name}`,
    application,
    teamNames: parseTeams(application.teams),
    teams: listTeams(),
    statuses: APPLICATION_STATUSES,
    volunteer: getVolunteerByApplication(application.id),
    canWrite: can(res.locals.user, 'people.write') || can(res.locals.user, 'people.own'),
    canDelete: can(res.locals.user, 'people.write'),
  }).catch(next);
});

adminRouter.post('/candidatures/:id', requirePerm('people.read'), (req, res, next) => {
  const id = numericId(req.params.id);
  const application = id && getApplication(id);
  const team = teamOf(res.locals.user);
  if (!application || !canSeeApplication(res.locals.user, application, team?.slug)) return deny(req, res);
  if (!can(res.locals.user, 'people.write') && !can(res.locals.user, 'people.own')) return deny(req, res);
  const data = parseApplicationUpdate(req.body);
  updateApplication(id, data);
  addAudit(res.locals.user.id, 'maj-candidature', 'application', id);
  flash(req, 'ok', 'Candidature mise à jour.');
  return res.redirect(`/admin/candidatures/${id}`);
});

adminRouter.post('/candidatures/:id/supprimer', requirePerm('people.write'), (req, res) => {
  const id = numericId(req.params.id);
  if (id && getApplication(id)) {
    deleteApplication(id);
    addAudit(res.locals.user.id, 'suppression-candidature', 'application', id);
    flash(req, 'ok', 'Candidature supprimée.');
  }
  return res.redirect('/admin/candidatures');
});

adminRouter.post('/candidatures/:id/benevole', requirePerm('people.read'), (req, res, next) => {
  const id = numericId(req.params.id);
  const application = id && getApplication(id);
  const team = teamOf(res.locals.user);
  if (!application || !canSeeApplication(res.locals.user, application, team?.slug)) return deny(req, res);
  if (getVolunteerByApplication(id)) {
    flash(req, 'err', 'Une fiche bénévole existe déjà pour cette candidature.');
    return res.redirect(`/admin/candidatures/${id}`);
  }
  const slugs = parseTeams(application.teams);
  let teamId = null;
  if (can(res.locals.user, 'people.write')) {
    const match = slugs.length === 1 ? getTeamById(listTeams().find((item) => item.slug === slugs[0])?.id) : null;
    teamId = match?.id || null;
  } else if (can(res.locals.user, 'people.own')) {
    teamId = res.locals.user.team_id;
  } else {
    return deny(req, res);
  }
  try {
    const volunteerId = insertVolunteer({
      application_id: id,
      last_name: application.last_name,
      first_name: application.first_name,
      email: application.email,
      phone: application.phone,
      skills: application.skills,
      availability: application.availability,
      team_id: teamId,
      status: 'actif',
      notes: '',
    });
    if (application.status !== 'acceptee') updateApplication(id, { status: 'acceptee', internal_notes: application.internal_notes });
    addAudit(res.locals.user.id, 'creation-benevole', 'volunteer', volunteerId);
    flash(req, 'ok', 'Fiche bénévole créée.');
    return res.redirect(`/admin/benevoles/${volunteerId}`);
  } catch (error) {
    return next(error);
  }
});

adminRouter.get('/benevoles/export.csv', requirePerm('export'), (req, res) => {
  const header = ['Nom', 'Prénom', 'E-mail', 'Téléphone', 'Compétences', 'Disponibilités', 'Équipe', 'Statut', 'Créé le'];
  const lines = [header, ...listVolunteers().map((item) => [
    item.last_name, item.first_name, item.email, item.phone, item.skills, item.availability,
    item.team_name || '', label(VOLUNTEER_STATUSES, item.status), item.created_at,
  ])];
  addAudit(res.locals.user.id, 'export-benevoles', 'volunteer', null);
  res.set('Content-Type', 'text/csv; charset=utf-8');
  res.set('Content-Disposition', 'attachment; filename="benevoles-hospitali13.csv"');
  res.set('Cache-Control', 'no-store');
  return res.send(`\uFEFF${lines.map((line) => line.map(csvCell).join(',')).join('\n')}`);
});

adminRouter.get('/benevoles', requirePerm('people.read'), (req, res, next) => {
  adminPage(res, 'volunteers', {
    title: 'Bénévoles',
    rows: volunteersFor(res.locals.user),
    statuses: VOLUNTEER_STATUSES,
    canExport: can(res.locals.user, 'export'),
  }).catch(next);
});

adminRouter.get('/benevoles/nouveau', requirePerm('people.write'), (req, res, next) => {
  adminPage(res, 'volunteer-form', {
    title: 'Nouveau bénévole',
    volunteer: { status: 'actif', team_id: '', notes: '' },
    teams: listTeams(),
    statuses: VOLUNTEER_STATUSES,
    errors: [],
    canEdit: true,
  }).catch(next);
});

adminRouter.post('/benevoles', requirePerm('people.write'), (req, res, next) => {
  const parsed = parseVolunteer(req.body);
  if (parsed.errors.length) {
    res.status(422);
    return adminPage(res, 'volunteer-form', {
      title: 'Nouveau bénévole',
      volunteer: parsed.data,
      teams: listTeams(),
      statuses: VOLUNTEER_STATUSES,
      errors: parsed.errors,
      canEdit: true,
    }).catch(next);
  }
  const id = insertVolunteer(parsed.data);
  addAudit(res.locals.user.id, 'creation-benevole', 'volunteer', id);
  flash(req, 'ok', 'Bénévole enregistré.');
  return res.redirect(`/admin/benevoles/${id}`);
});

adminRouter.get('/benevoles/:id', requirePerm('people.read'), (req, res, next) => {
  const volunteer = getVolunteer(numericId(req.params.id));
  if (!volunteer || !canTouchVolunteer(res.locals.user, volunteer) && !can(res.locals.user, 'people.write')) {
    if (!volunteer || !canTouchVolunteer(res.locals.user, volunteer)) return deny(req, res);
  }
  adminPage(res, 'volunteer-form', {
    title: `${volunteer.first_name} ${volunteer.last_name}`,
    volunteer,
    teams: listTeams(),
    statuses: VOLUNTEER_STATUSES,
    errors: [],
    canEdit: can(res.locals.user, 'people.write') || canTouchVolunteer(res.locals.user, volunteer),
    canDelete: can(res.locals.user, 'people.write'),
  }).catch(next);
});

adminRouter.post('/benevoles/:id', requirePerm('people.read'), (req, res, next) => {
  const volunteer = getVolunteer(numericId(req.params.id));
  if (!volunteer || !canTouchVolunteer(res.locals.user, volunteer)) return deny(req, res);
  const parsed = parseVolunteer(req.body);
  if (!can(res.locals.user, 'people.write')) parsed.data.team_id = res.locals.user.team_id;
  if (parsed.errors.length) {
    res.status(422);
    return adminPage(res, 'volunteer-form', {
      title: `${volunteer.first_name} ${volunteer.last_name}`,
      volunteer: { ...volunteer, ...parsed.data },
      teams: listTeams(),
      statuses: VOLUNTEER_STATUSES,
      errors: parsed.errors,
      canEdit: true,
      canDelete: can(res.locals.user, 'people.write'),
    }).catch(next);
  }
  updateVolunteer(volunteer.id, parsed.data);
  addAudit(res.locals.user.id, 'maj-benevole', 'volunteer', volunteer.id);
  flash(req, 'ok', 'Fiche bénévole enregistrée.');
  return res.redirect(`/admin/benevoles/${volunteer.id}`);
});

adminRouter.post('/benevoles/:id/supprimer', requirePerm('people.write'), (req, res) => {
  const id = numericId(req.params.id);
  if (id) deleteVolunteer(id);
  addAudit(res.locals.user.id, 'suppression-benevole', 'volunteer', id);
  flash(req, 'ok', 'Fiche bénévole supprimée.');
  return res.redirect('/admin/benevoles');
});

adminRouter.get('/equipes', requirePerm('content.read'), (req, res, next) => {
  adminPage(res, 'teams', { title: 'Équipes', rows: listTeams() }).catch(next);
});

adminRouter.get('/equipes/:id', requirePerm('content.read'), (req, res, next) => {
  const team = getTeamById(numericId(req.params.id));
  if (!team) return deny(req, res);
  adminPage(res, 'team-form', {
    title: `Équipe ${team.name}`,
    team,
    errors: [],
    canEdit: canEditTeam(res.locals.user, team),
    structure: can(res.locals.user, 'content.write'),
    icons: ICON_NAMES,
  }).catch(next);
});

adminRouter.post('/equipes/:id', requirePerm('content.read'), (req, res, next) => {
  const team = getTeamById(numericId(req.params.id));
  if (!team || !canEditTeam(res.locals.user, team)) return deny(req, res);
  const parsed = parseTeam(req.body, { allowStructure: can(res.locals.user, 'content.write') });
  const data = {
    slug: team.slug,
    position: team.position,
    name: team.name,
    role_summary: team.role_summary,
    missions: team.missions,
    human_needs: team.human_needs,
    skills: team.skills,
    materials: team.materials,
    manager_name: team.manager_name,
    icon: team.icon,
    published: team.published,
    ...parsed.data,
  };
  const errors = [...parsed.errors, ...slugError('teams', data.slug, team.id)];
  if (errors.length) {
    res.status(422);
    return adminPage(res, 'team-form', {
      title: `Équipe ${team.name}`,
      team: { ...team, ...data },
      errors,
      canEdit: true,
      structure: can(res.locals.user, 'content.write'),
      icons: ICON_NAMES,
    }).catch(next);
  }
  updateTeam(team.id, data);
  addAudit(res.locals.user.id, 'maj-equipe', 'team', team.id);
  flash(req, 'ok', 'Équipe enregistrée.');
  return res.redirect(`/admin/equipes/${team.id}`);
});

adminRouter.get('/espaces', requirePerm('content.read'), (req, res, next) => {
  adminPage(res, 'spaces', { title: 'Espaces', rows: listSpaces() }).catch(next);
});

adminRouter.get('/espaces/:id', requirePerm('content.read'), (req, res, next) => {
  const space = getSpaceById(numericId(req.params.id));
  if (!space) return deny(req, res);
  adminPage(res, 'space-form', {
    title: space.name,
    space,
    teams: listTeams(),
    gallery: listMedia('space', space.id),
    errors: [],
    canEdit: can(res.locals.user, 'content.write'),
    icons: ICON_NAMES,
  }).catch(next);
});

adminRouter.post('/espaces/:id', requirePerm('content.write'), (req, res, next) => {
  const space = getSpaceById(numericId(req.params.id));
  if (!space) return deny(req, res);
  const parsed = parseSpace(req.body);
  const errors = [...parsed.errors, ...slugError('spaces', parsed.data.slug, space.id)];
  if (errors.length) {
    res.status(422);
    return adminPage(res, 'space-form', {
      title: space.name,
      space: { ...space, ...parsed.data },
      teams: listTeams(),
      gallery: listMedia('space', space.id),
      errors,
      canEdit: true,
      icons: ICON_NAMES,
    }).catch(next);
  }
  updateSpace(space.id, parsed.data);
  addAudit(res.locals.user.id, 'maj-espace', 'space', space.id);
  flash(req, 'ok', 'Espace enregistré.');
  return res.redirect(`/admin/espaces/${space.id}`);
});

adminRouter.post('/espaces/:id/medias', requirePerm('content.write'), withFiles([{ name: 'image', maxCount: 1 }], '/admin/espaces', async (req, res) => {
  const space = getSpaceById(numericId(req.params.id));
  const file = req.files?.image?.[0];
  if (!space || !file) {
    flash(req, 'err', 'Image manquante.');
    return res.redirect(space ? `/admin/espaces/${space.id}` : '/admin/espaces');
  }
  const alt = clean(req.body.alt, 180);
  if (!alt) {
    fs.unlink(file.path, () => {});
    flash(req, 'err', "Le texte alternatif est obligatoire.");
    return res.redirect(`/admin/espaces/${space.id}`);
  }
  addMedia({ entity_type: 'space', entity_id: space.id, path: file.filename, alt, sort_order: 0 });
  addAudit(res.locals.user.id, 'media-espace', 'space', space.id);
  flash(req, 'ok', 'Image ajoutée.');
  return res.redirect(`/admin/espaces/${space.id}`);
}));

adminRouter.post('/medias/:id/supprimer', requirePerm('content.write'), (req, res) => {
  const media = getMedia(numericId(req.params.id));
  if (!media) return res.redirect('/admin/espaces');
  deleteMedia(media.id);
  unlinkIfOrphan(media.path);
  const back = media.entity_type === 'space' ? `/admin/espaces/${media.entity_id}` : '/admin';
  flash(req, 'ok', 'Image retirée.');
  return res.redirect(back);
});

adminRouter.get('/planning', requirePerm('content.read'), (req, res, next) => {
  adminPage(res, 'planning', {
    title: 'Planning',
    slots: listSlots(),
    meals: listMeals(),
    categories: SLOT_CATEGORIES,
    canEdit: can(res.locals.user, 'content.write'),
    icons: ICON_NAMES,
  }).catch(next);
});

adminRouter.post('/planning', requirePerm('content.write'), (req, res, next) => {
  const parsed = parseSlot(req.body);
  if (parsed.errors.length) {
    flash(req, 'err', parsed.errors[0].message);
    return res.redirect('/admin/planning');
  }
  insertSlot(parsed.data);
  addAudit(res.locals.user.id, 'creation-creneau', 'schedule', null);
  flash(req, 'ok', 'Créneau ajouté.');
  return res.redirect('/admin/planning');
});

adminRouter.post('/planning/:id', requirePerm('content.write'), (req, res) => {
  const slot = getSlot(numericId(req.params.id));
  if (!slot) return res.redirect('/admin/planning');
  const parsed = parseSlot(req.body);
  if (parsed.errors.length) {
    flash(req, 'err', parsed.errors[0].message);
    return res.redirect('/admin/planning');
  }
  updateSlot(slot.id, parsed.data);
  flash(req, 'ok', 'Créneau enregistré.');
  return res.redirect('/admin/planning');
});

adminRouter.post('/planning/:id/supprimer', requirePerm('content.write'), (req, res) => {
  const id = numericId(req.params.id);
  if (id) deleteSlot(id);
  flash(req, 'ok', 'Créneau supprimé.');
  return res.redirect('/admin/planning');
});

adminRouter.post('/repas', requirePerm('content.write'), (req, res) => {
  const parsed = parseMeal(req.body);
  if (parsed.errors.length) {
    flash(req, 'err', parsed.errors[0].message);
    return res.redirect('/admin/planning');
  }
  insertMeal(parsed.data);
  flash(req, 'ok', 'Repas ajouté.');
  return res.redirect('/admin/planning');
});

adminRouter.post('/repas/:id', requirePerm('content.write'), (req, res) => {
  const meal = getMeal(numericId(req.params.id));
  if (!meal) return res.redirect('/admin/planning');
  const parsed = parseMeal(req.body);
  if (parsed.errors.length) {
    flash(req, 'err', parsed.errors[0].message);
    return res.redirect('/admin/planning');
  }
  updateMeal(meal.id, parsed.data);
  flash(req, 'ok', 'Repas enregistré.');
  return res.redirect('/admin/planning');
});

adminRouter.post('/repas/:id/supprimer', requirePerm('content.write'), (req, res) => {
  const id = numericId(req.params.id);
  if (id) deleteMeal(id);
  flash(req, 'ok', 'Repas supprimé.');
  return res.redirect('/admin/planning');
});

function needLists() {
  return {
    boards: NEED_BOARDS,
    categories: NEED_CATEGORIES,
    foodCategories: FOOD_CATEGORIES,
    statuses: NEED_STATUSES,
    priorities: PRIORITIES,
    acceptance: ACCEPTANCE,
    stocks: STOCK_STATUSES,
    icons: ICON_NAMES,
  };
}

adminRouter.get('/besoins', requirePerm('content.read'), (req, res, next) => {
  const board = req.query.board === 'restauration' ? 'restauration' : 'dispositif';
  adminPage(res, 'needs', {
    title: 'Besoins',
    board,
    rows: listNeeds({ board }),
    canEdit: can(res.locals.user, 'content.write'),
    ...needLists(),
  }).catch(next);
});

adminRouter.get('/besoins/nouveau', requirePerm('content.write'), (req, res, next) => {
  adminPage(res, 'need-form', {
    title: 'Nouveau besoin',
    need: { board: req.query.board === 'restauration' ? 'restauration' : 'dispositif', status: 'en_attente', published: 1, stock_status: 'non_renseigne' },
    errors: [],
    canEdit: true,
    ...needLists(),
  }).catch(next);
});

adminRouter.post('/besoins', requirePerm('content.write'), (req, res, next) => {
  const parsed = parseNeed(req.body);
  const errors = [...parsed.errors, ...slugError('needs', parsed.data.slug, 0)];
  if (errors.length) {
    res.status(422);
    return adminPage(res, 'need-form', {
      title: 'Nouveau besoin', need: parsed.data, errors, canEdit: true, ...needLists(),
    }).catch(next);
  }
  const id = insertNeed(parsed.data);
  addAudit(res.locals.user.id, 'creation-besoin', 'need', id);
  flash(req, 'ok', 'Besoin enregistré.');
  return res.redirect(`/admin/besoins/${id}`);
});

adminRouter.get('/besoins/:id', requirePerm('content.read'), (req, res, next) => {
  const need = getNeedById(numericId(req.params.id));
  if (!need) return deny(req, res);
  adminPage(res, 'need-form', {
    title: need.title,
    need,
    errors: [],
    canEdit: can(res.locals.user, 'content.write'),
    ...needLists(),
  }).catch(next);
});

adminRouter.post('/besoins/:id', requirePerm('content.write'), (req, res, next) => {
  const need = getNeedById(numericId(req.params.id));
  if (!need) return deny(req, res);
  const parsed = parseNeed(req.body);
  const errors = [...parsed.errors, ...slugError('needs', parsed.data.slug, need.id)];
  if (errors.length) {
    res.status(422);
    return adminPage(res, 'need-form', {
      title: need.title, need: { ...need, ...parsed.data }, errors, canEdit: true, ...needLists(),
    }).catch(next);
  }
  updateNeed(need.id, parsed.data);
  addAudit(res.locals.user.id, 'maj-besoin', 'need', need.id);
  flash(req, 'ok', 'Besoin enregistré.');
  return res.redirect(`/admin/besoins/${need.id}`);
});

adminRouter.post('/besoins/:id/supprimer', requirePerm('content.write'), (req, res) => {
  const need = getNeedById(numericId(req.params.id));
  if (need) deleteNeed(need.id);
  flash(req, 'ok', 'Besoin supprimé.');
  return res.redirect('/admin/besoins');
});

adminRouter.get('/ateliers', requirePerm('content.read'), (req, res, next) => {
  adminPage(res, 'activities', {
    title: 'Ateliers',
    rows: listActivities(),
    categories: ACTIVITY_CATEGORIES,
    canEdit: can(res.locals.user, 'content.write'),
  }).catch(next);
});

adminRouter.get('/ateliers/nouveau', requirePerm('content.write'), (req, res, next) => {
  adminPage(res, 'activity-form', {
    title: 'Nouvel atelier',
    activity: { status: 'envisaged', published: 0 },
    teams: listTeams(),
    categories: ACTIVITY_CATEGORIES,
    statuses: ACTIVITY_STATUSES,
    errors: [],
    canEdit: true,
  }).catch(next);
});

adminRouter.post('/ateliers', requirePerm('content.write'), (req, res, next) => {
  const parsed = parseActivity(req.body);
  const errors = [...parsed.errors, ...slugError('activities', parsed.data.slug, 0)];
  if (errors.length) {
    res.status(422);
    return adminPage(res, 'activity-form', {
      title: 'Nouvel atelier', activity: parsed.data, teams: listTeams(),
      categories: ACTIVITY_CATEGORIES, statuses: ACTIVITY_STATUSES, errors, canEdit: true,
    }).catch(next);
  }
  const id = insertActivity(parsed.data);
  addAudit(res.locals.user.id, 'creation-atelier', 'activity', id);
  flash(req, 'ok', 'Atelier enregistré.');
  return res.redirect(`/admin/ateliers/${id}`);
});

adminRouter.get('/ateliers/:id', requirePerm('content.read'), (req, res, next) => {
  const activity = getActivityById(numericId(req.params.id));
  if (!activity) return deny(req, res);
  adminPage(res, 'activity-form', {
    title: activity.title,
    activity,
    teams: listTeams(),
    categories: ACTIVITY_CATEGORIES,
    statuses: ACTIVITY_STATUSES,
    errors: [],
    canEdit: can(res.locals.user, 'content.write'),
  }).catch(next);
});

adminRouter.post('/ateliers/:id', requirePerm('content.write'), (req, res, next) => {
  const activity = getActivityById(numericId(req.params.id));
  if (!activity) return deny(req, res);
  const parsed = parseActivity(req.body);
  const errors = [...parsed.errors, ...slugError('activities', parsed.data.slug, activity.id)];
  if (errors.length) {
    res.status(422);
    return adminPage(res, 'activity-form', {
      title: activity.title, activity: { ...activity, ...parsed.data }, teams: listTeams(),
      categories: ACTIVITY_CATEGORIES, statuses: ACTIVITY_STATUSES, errors, canEdit: true,
    }).catch(next);
  }
  updateActivity(activity.id, parsed.data);
  flash(req, 'ok', 'Atelier enregistré.');
  return res.redirect(`/admin/ateliers/${activity.id}`);
});

adminRouter.post('/ateliers/:id/supprimer', requirePerm('content.write'), (req, res) => {
  const id = numericId(req.params.id);
  if (id) deleteActivity(id);
  flash(req, 'ok', 'Atelier supprimé.');
  return res.redirect('/admin/ateliers');
});

adminRouter.get('/partenaires', requirePerm('content.read'), (req, res, next) => {
  adminPage(res, 'partners', {
    title: 'Partenaires',
    rows: listPartners(),
    associations: listAssociations(),
    canEdit: can(res.locals.user, 'content.write'),
  }).catch(next);
});

adminRouter.get('/partenaires/nouveau', requirePerm('content.write'), (req, res, next) => {
  adminPage(res, 'partner-form', {
    title: 'Nouveau partenaire',
    partner: { status: 'en_attente', published: 0, logo_authorized: 0 },
    categories: PARTNER_CATEGORIES,
    statuses: PARTNER_STATUSES,
    errors: [],
    canEdit: true,
  }).catch(next);
});

adminRouter.post('/partenaires', requirePerm('content.write'), withFiles([{ name: 'logo', maxCount: 1 }], '/admin/partenaires', async (req, res, next) => {
  const parsed = parsePartner(req.body);
  if (parsed.errors.length) {
    if (req.files?.logo?.[0]) fs.unlink(req.files.logo[0].path, () => {});
    res.status(422);
    return adminPage(res, 'partner-form', {
      title: 'Nouveau partenaire', partner: parsed.data, categories: PARTNER_CATEGORIES,
      statuses: PARTNER_STATUSES, errors: parsed.errors, canEdit: true,
    });
  }
  const file = req.files?.logo?.[0];
  const id = insertPartner({ ...parsed.data, logo_path: file ? file.filename : null });
  addAudit(res.locals.user.id, 'creation-partenaire', 'partner', id);
  flash(req, 'ok', 'Partenaire enregistré.');
  return res.redirect(`/admin/partenaires/${id}`);
}));

adminRouter.get('/partenaires/:id', requirePerm('content.read'), (req, res, next) => {
  const partner = getPartner(numericId(req.params.id));
  if (!partner) return deny(req, res);
  adminPage(res, 'partner-form', {
    title: partner.name,
    partner,
    categories: PARTNER_CATEGORIES,
    statuses: PARTNER_STATUSES,
    errors: [],
    canEdit: can(res.locals.user, 'content.write'),
  }).catch(next);
});

adminRouter.post('/partenaires/:id', requirePerm('content.write'), withFiles([{ name: 'logo', maxCount: 1 }], '/admin/partenaires', async (req, res) => {
  const partner = getPartner(numericId(req.params.id));
  if (!partner) return deny(req, res);
  const parsed = parsePartner(req.body);
  if (parsed.errors.length) {
    if (req.files?.logo?.[0]) fs.unlink(req.files.logo[0].path, () => {});
    res.status(422);
    return adminPage(res, 'partner-form', {
      title: partner.name, partner: { ...partner, ...parsed.data }, categories: PARTNER_CATEGORIES,
      statuses: PARTNER_STATUSES, errors: parsed.errors, canEdit: true,
    });
  }
  let logo = partner.logo_path;
  const file = req.files?.logo?.[0];
  if (file) logo = file.filename;
  if (req.body.remove_logo === '1') logo = null;
  const previous = partner.logo_path;
  updatePartner(partner.id, { ...parsed.data, logo_path: logo });
  if (previous && previous !== logo) unlinkIfOrphan(previous);
  flash(req, 'ok', 'Partenaire enregistré.');
  return res.redirect(`/admin/partenaires/${partner.id}`);
}));

adminRouter.post('/partenaires/:id/supprimer', requirePerm('content.write'), (req, res) => {
  const partner = getPartner(numericId(req.params.id));
  if (partner) {
    deletePartner(partner.id);
    unlinkIfOrphan(partner.logo_path);
  }
  flash(req, 'ok', 'Partenaire supprimé.');
  return res.redirect('/admin/partenaires');
});

adminRouter.get('/associations/:id', requirePerm('content.read'), (req, res, next) => {
  const association = getAssociation(numericId(req.params.id));
  if (!association) return deny(req, res);
  let socials = {};
  try { socials = JSON.parse(association.socials || '{}'); } catch { socials = {}; }
  adminPage(res, 'association-form', {
    title: association.name,
    association,
    socials,
    errors: [],
    canEdit: can(res.locals.user, 'content.write'),
  }).catch(next);
});

adminRouter.post('/associations/:id', requirePerm('content.write'), withFiles([{ name: 'logo', maxCount: 1 }, { name: 'photo', maxCount: 1 }], '/admin/partenaires', async (req, res) => {
  const association = getAssociation(numericId(req.params.id));
  if (!association) return deny(req, res);
  const parsed = parseAssociation(req.body);
  if (parsed.errors.length) {
    res.status(422);
    return adminPage(res, 'association-form', {
      title: association.name,
      association: { ...association, ...parsed.data },
      socials: JSON.parse(parsed.data.socials || '{}'),
      errors: parsed.errors,
      canEdit: true,
    });
  }
  let logo = association.logo_path;
  let photo = association.photo_path;
  if (req.files?.logo?.[0]) logo = req.files.logo[0].filename;
  if (req.files?.photo?.[0]) {
    if (!parsed.data.photo_alt) {
      fs.unlink(req.files.photo[0].path, () => {});
      flash(req, 'err', 'Décrivez la photo (texte alternatif).');
      return res.redirect(`/admin/associations/${association.id}`);
    }
    photo = req.files.photo[0].filename;
  }
  if (req.body.remove_logo === '1') logo = null;
  if (req.body.remove_photo === '1') photo = null;
  updateAssociation(association.id, { ...parsed.data, logo_path: logo, photo_path: photo });
  if (association.logo_path && association.logo_path !== logo) unlinkIfOrphan(association.logo_path);
  if (association.photo_path && association.photo_path !== photo) unlinkIfOrphan(association.photo_path);
  flash(req, 'ok', 'Association enregistrée.');
  return res.redirect(`/admin/associations/${association.id}`);
}));

adminRouter.get('/actualites', requirePerm('content.read'), (req, res, next) => {
  adminPage(res, 'articles', {
    title: 'Actualités',
    rows: listArticles(),
    categories: ARTICLE_CATEGORIES,
    canEdit: can(res.locals.user, 'content.write'),
  }).catch(next);
});

adminRouter.get('/actualites/nouvelle', requirePerm('content.write'), (req, res, next) => {
  adminPage(res, 'article-form', {
    title: 'Nouvel article',
    article: { status: 'draft', category: 'actualites' },
    categories: ARTICLE_CATEGORIES,
    errors: [],
    canEdit: true,
  }).catch(next);
});

adminRouter.post('/actualites', requirePerm('content.write'), withFiles([{ name: 'cover', maxCount: 1 }], '/admin/actualites', async (req, res) => {
  const parsed = parseArticle(req.body);
  const errors = [...parsed.errors, ...slugError('articles', parsed.data.slug, 0)];
  const file = req.files?.cover?.[0];
  if (file && !parsed.data.cover_alt) errors.push({ field: 'cover_alt', message: "Décrivez l'image (texte alternatif)." });
  if (errors.length) {
    if (file) fs.unlink(file.path, () => {});
    res.status(422);
    return adminPage(res, 'article-form', {
      title: 'Nouvel article', article: parsed.data, categories: ARTICLE_CATEGORIES, errors, canEdit: true,
    });
  }
  const now = nowIso();
  const id = insertArticle({
    ...parsed.data,
    excerpt: parsed.data.excerpt || excerptFrom(parsed.data.content),
    cover_path: file ? file.filename : null,
    published_at: parsed.data.status === 'published' ? now : null,
    created_at: now,
    author_id: res.locals.user.id,
  });
  addAudit(res.locals.user.id, 'creation-article', 'article', id);
  flash(req, 'ok', 'Article enregistré.');
  return res.redirect(`/admin/actualites/${id}`);
}));

adminRouter.get('/actualites/:id', requirePerm('content.read'), (req, res, next) => {
  const article = getArticleById(numericId(req.params.id));
  if (!article) return deny(req, res);
  adminPage(res, 'article-form', {
    title: article.title,
    article,
    categories: ARTICLE_CATEGORIES,
    errors: [],
    canEdit: can(res.locals.user, 'content.write'),
  }).catch(next);
});

adminRouter.post('/actualites/:id', requirePerm('content.write'), withFiles([{ name: 'cover', maxCount: 1 }], '/admin/actualites', async (req, res) => {
  const article = getArticleById(numericId(req.params.id));
  if (!article) return deny(req, res);
  const parsed = parseArticle(req.body);
  const errors = [...parsed.errors, ...slugError('articles', parsed.data.slug, article.id)];
  const file = req.files?.cover?.[0];
  const cover = file ? file.filename : (req.body.remove_cover === '1' ? null : article.cover_path);
  if (cover && !parsed.data.cover_alt) errors.push({ field: 'cover_alt', message: "Décrivez l'image (texte alternatif)." });
  if (errors.length) {
    if (file) fs.unlink(file.path, () => {});
    res.status(422);
    return adminPage(res, 'article-form', {
      title: article.title, article: { ...article, ...parsed.data }, categories: ARTICLE_CATEGORIES, errors, canEdit: true,
    });
  }
  const publishedAt = parsed.data.status === 'published' ? (article.published_at || nowIso()) : article.published_at;
  updateArticle(article.id, {
    ...parsed.data,
    excerpt: parsed.data.excerpt || excerptFrom(parsed.data.content),
    cover_path: cover,
    published_at: publishedAt,
  });
  if (article.cover_path && article.cover_path !== cover) unlinkIfOrphan(article.cover_path);
  flash(req, 'ok', 'Article enregistré.');
  return res.redirect(`/admin/actualites/${article.id}`);
}));

adminRouter.post('/actualites/:id/supprimer', requirePerm('content.write'), (req, res) => {
  const article = getArticleById(numericId(req.params.id));
  if (article) {
    deleteArticle(article.id);
    unlinkIfOrphan(article.cover_path);
  }
  flash(req, 'ok', 'Article supprimé.');
  return res.redirect('/admin/actualites');
});

adminRouter.get('/documents', requirePerm('content.read'), (req, res, next) => {
  adminPage(res, 'documents', {
    title: 'Documents',
    rows: listDocuments(),
    categories: DOCUMENT_CATEGORIES,
    canEdit: can(res.locals.user, 'content.write'),
    errors: [],
  }).catch(next);
});

adminRouter.post('/documents', requirePerm('content.write'), withFiles([{ name: 'document', maxCount: 1 }], '/admin/documents', async (req, res) => {
  const parsed = parseDocument(req.body);
  const file = req.files?.document?.[0];
  if (parsed.data.published && !file) parsed.errors.push({ field: 'document', message: 'Ajoutez un fichier avant de publier.' });
  if (parsed.errors.length) {
    if (file) fs.unlink(file.path, () => {});
    flash(req, 'err', parsed.errors[0].message);
    return res.redirect('/admin/documents');
  }
  const id = insertDocument({
    ...parsed.data,
    file_path: file ? file.filename : null,
    original_name: file ? safeOriginalName(file.originalname) : null,
  });
  addAudit(res.locals.user.id, 'creation-document', 'document', id);
  flash(req, 'ok', 'Document enregistré.');
  return res.redirect('/admin/documents');
}));

adminRouter.post('/documents/:id', requirePerm('content.write'), (req, res) => {
  const document = getDocument(numericId(req.params.id));
  if (!document) return res.redirect('/admin/documents');
  const parsed = parseDocument(req.body);
  if (parsed.data.published && !document.file_path) {
    flash(req, 'err', 'Ce document n\'a pas de fichier à publier.');
    return res.redirect('/admin/documents');
  }
  if (parsed.errors.length) {
    flash(req, 'err', parsed.errors[0].message);
    return res.redirect('/admin/documents');
  }
  updateDocument(document.id, { ...parsed.data, file_path: document.file_path, original_name: document.original_name });
  flash(req, 'ok', 'Document mis à jour.');
  return res.redirect('/admin/documents');
});

adminRouter.post('/documents/:id/supprimer', requirePerm('content.write'), (req, res) => {
  const document = getDocument(numericId(req.params.id));
  if (document) {
    deleteDocument(document.id);
    unlinkIfOrphan(document.file_path);
  }
  flash(req, 'ok', 'Document supprimé.');
  return res.redirect('/admin/documents');
});

adminRouter.get('/messages', requirePerm('messages.read'), (req, res, next) => {
  adminPage(res, 'messages', { title: 'Messages', rows: listMessages() }).catch(next);
});

adminRouter.get('/messages/:id', requirePerm('messages.read'), (req, res, next) => {
  const message = getMessage(numericId(req.params.id));
  if (!message || message.status === 'spam') return deny(req, res);
  adminPage(res, 'message', {
    title: `Message de ${message.name}`,
    message,
    canWrite: can(res.locals.user, 'messages.write'),
  }).catch(next);
});

adminRouter.post('/messages/:id', requirePerm('messages.write'), (req, res) => {
  const id = numericId(req.params.id);
  if (!id || !getMessage(id)) return res.redirect('/admin/messages');
  updateMessage(id, parseMessageStatus(req.body.status));
  flash(req, 'ok', 'Message mis à jour.');
  return res.redirect(`/admin/messages/${id}`);
});

adminRouter.post('/messages/:id/supprimer', requirePerm('messages.write'), (req, res) => {
  const id = numericId(req.params.id);
  if (id) deleteMessage(id);
  flash(req, 'ok', 'Message supprimé.');
  return res.redirect('/admin/messages');
});

adminRouter.get('/indicateurs', requirePerm('content.read'), (req, res, next) => {
  adminPage(res, 'indicators', {
    title: 'Indicateurs',
    rows: listIndicators(),
    order: INDICATORS,
    canEdit: can(res.locals.user, 'content.write'),
  }).catch(next);
});

adminRouter.post('/indicateurs', requirePerm('content.write'), (req, res) => {
  for (const [key] of INDICATORS) setIndicator(key, parseIndicator(req.body[key]));
  addAudit(res.locals.user.id, 'maj-indicateurs', 'indicator', null);
  flash(req, 'ok', 'Indicateurs enregistrés. Un champ vide reste « à venir » sur le site.');
  return res.redirect('/admin/indicateurs');
});

adminRouter.get('/reglages', requirePerm('settings.write'), (req, res, next) => {
  adminPage(res, 'settings', { title: 'Réglages', errors: [] }).catch(next);
});

adminRouter.post('/reglages', requirePerm('settings.write'), withFiles(
  [{ name: 'logo', maxCount: 1 }, { name: 'hero', maxCount: 1 }],
  '/admin/reglages',
  async (req, res) => {
    const parsed = parseSettings(req.body);
    if (parsed.errors.length) {
      res.status(422);
      return adminPage(res, 'settings', { title: 'Réglages', errors: parsed.errors, draft: parsed.data });
    }
    const current = res.locals.settings;
    const nextSettings = { ...parsed.data };
    let logo = current.logo_hospitali;
    let hero = current.hero_image;
    if (req.files?.logo?.[0]) logo = req.files.logo[0].filename;
    if (req.files?.hero?.[0]) hero = req.files.hero[0].filename;
    if (req.body.remove_logo === '1') logo = '';
    if (req.body.remove_hero === '1') hero = '';
    nextSettings.logo_hospitali = logo || '';
    nextSettings.hero_image = hero || '';
    saveSettings(nextSettings);
    if (current.logo_hospitali && current.logo_hospitali !== logo) unlinkIfOrphan(current.logo_hospitali);
    if (current.hero_image && current.hero_image !== hero) unlinkIfOrphan(current.hero_image);
    addAudit(res.locals.user.id, 'maj-reglages', 'settings', null);
    flash(req, 'ok', 'Réglages enregistrés.');
    return res.redirect('/admin/reglages');
  },
));

adminRouter.get('/utilisateurs', requirePerm('users.read'), (req, res, next) => {
  adminPage(res, 'users', { title: 'Utilisateurs', rows: listUsers(), roles: ROLES }).catch(next);
});

adminRouter.get('/utilisateurs/nouveau', requirePerm('users.write'), (req, res, next) => {
  adminPage(res, 'user-form', {
    title: 'Nouveau compte',
    account: { role: 'viewer', active: 1 },
    roles: ROLES.filter((item) => item[0] !== 'super_admin' || res.locals.user.role === 'super_admin'),
    teams: listTeams(),
    errors: [],
  }).catch(next);
});

adminRouter.post('/utilisateurs', requirePerm('users.write'), async (req, res, next) => {
  try {
    const parsed = parseUser(req.body, { actor: res.locals.user });
    const existing = getUserByEmail(parsed.data.email);
    if (existing) parsed.errors.push({ field: 'email', message: 'Cet e-mail est déjà utilisé.' });
    if (parsed.errors.length) {
      res.status(422);
      return adminPage(res, 'user-form', {
        title: 'Nouveau compte', account: parsed.data,
        roles: ROLES.filter((item) => item[0] !== 'super_admin' || res.locals.user.role === 'super_admin'),
        teams: listTeams(), errors: parsed.errors,
      });
    }
    const id = insertUser({ ...parsed.data, password_hash: bcrypt.hashSync(parsed.data.password, 12) });
    addAudit(res.locals.user.id, 'creation-compte', 'user', id);
    flash(req, 'ok', 'Compte créé.');
    return res.redirect('/admin/utilisateurs');
  } catch (error) {
    return next(error);
  }
});

adminRouter.get('/utilisateurs/:id', requirePerm('users.read'), (req, res, next) => {
  const account = getUserById(numericId(req.params.id));
  if (!account) return deny(req, res);
  adminPage(res, 'user-form', {
    title: account.display_name,
    account,
    roles: ROLES.filter((item) => item[0] !== 'super_admin' || res.locals.user.role === 'super_admin' || account.role === 'super_admin'),
    teams: listTeams(),
    errors: [],
    canEdit: can(res.locals.user, 'users.write') && (account.role !== 'super_admin' || res.locals.user.role === 'super_admin'),
  }).catch(next);
});

adminRouter.post('/utilisateurs/:id', requirePerm('users.write'), async (req, res, next) => {
  try {
    const account = getUserById(numericId(req.params.id));
    if (!account) return deny(req, res);
    if (account.role === 'super_admin' && res.locals.user.role !== 'super_admin') return deny(req, res);
    const parsed = parseUser(req.body, { actor: res.locals.user, current: account });
    const existing = getUserByEmail(parsed.data.email);
    if (existing && existing.id !== account.id) parsed.errors.push({ field: 'email', message: 'Cet e-mail est déjà utilisé.' });
    if (account.id === res.locals.user.id && !parsed.data.active) {
      parsed.errors.push({ field: 'active', message: 'Vous ne pouvez pas désactiver votre propre compte.' });
    }
    const demotion = account.role === 'super_admin' && (parsed.data.role !== 'super_admin' || !parsed.data.active);
    if (demotion && countActiveSuperAdmins(account.id) < 1) {
      parsed.errors.push({ field: 'role', message: 'Il doit rester au moins un super administrateur actif.' });
    }
    if (parsed.errors.length) {
      res.status(422);
      return adminPage(res, 'user-form', {
        title: account.display_name,
        account: { ...account, ...parsed.data },
        roles: ROLES.filter((item) => item[0] !== 'super_admin' || res.locals.user.role === 'super_admin'),
        teams: listTeams(),
        errors: parsed.errors,
        canEdit: true,
      });
    }
    updateUser(account.id, {
      ...parsed.data,
      password_hash: parsed.data.password ? bcrypt.hashSync(parsed.data.password, 12) : null,
    });
    addAudit(res.locals.user.id, 'maj-compte', 'user', account.id);
    flash(req, 'ok', 'Compte enregistré.');
    return res.redirect(`/admin/utilisateurs/${account.id}`);
  } catch (error) {
    return next(error);
  }
});

adminRouter.get('/journal', requirePerm('journal.read'), (req, res, next) => {
  adminPage(res, 'journal', { title: 'Journal', rows: listAudit(100) }).catch(next);
});

adminRouter.get('/sauvegarde', (req, res, next) => {
  if (res.locals.user.role !== 'super_admin') return deny(req, res);
  const dest = path.join(os.tmpdir(), `hospitali-${Date.now()}.sqlite`);
  try {
    backupTo(dest);
    addAudit(res.locals.user.id, 'sauvegarde', 'database', null);
    return res.download(dest, 'hospitali-sauvegarde.sqlite', () => fs.unlink(dest, () => {}));
  } catch (error) {
    return next(error);
  }
});

import { Router } from 'express';
import { CONTACT_CATEGORIES } from '../constants.js';
import { config } from '../config.js';
import { insertApplication, insertMessage, latestDocument, listAssociations, listTeams } from '../db.js';
import { sanitizeUrl } from '../helpers.js';
import { formLimiter } from '../limits.js';
import { notifyManagers } from '../mail.js';
import { flash, render } from '../http.js';
import { homeView } from './public.js';
import { parseApplication, parseMessage } from '../validate.js';

export const formRouter = Router();

function associationsForContact() {
  return listAssociations().map((item) => {
    let links = { facebook: '', instagram: '', autre: '' };
    try {
      const value = JSON.parse(item.socials || '{}');
      links = {
        facebook: sanitizeUrl(value.facebook || ''),
        instagram: sanitizeUrl(value.instagram || ''),
        autre: sanitizeUrl(value.autre || ''),
      };
    } catch { /* données illisibles : liens masqués */ }
    return { ...item, links, websiteSafe: sanitizeUrl(item.website) };
  });
}

formRouter.post('/rejoindre', formLimiter, async (req, res, next) => {
  try {
    const teams = listTeams({ published: true });
    const parsed = parseApplication(req.body, teams.map((team) => team.slug));
    if (parsed.spam) {
      flash(req, 'ok', 'Votre candidature est enregistrée. Elle sera étudiée par la coordination. Ce message ne vaut pas acceptation.');
      return res.redirect('/rejoindre#confirmation');
    }
    if (parsed.errors.length) {
      res.status(422);
      return render(res, 'pages/rejoindre', {
        title: "Devenir bénévole — HOSPITALI'13 Marseille",
        description: "Rejoindre une des neuf équipes prévues d'HOSPITALI'13 à Marseille.",
        crumbs: [{ href: '/', label: 'Accueil' }, { href: '/rejoindre', label: 'Nous rejoindre' }],
        teams,
        form: parsed.data,
        errors: parsed.errors,
        charte: latestDocument('charte'),
      });
    }
    const id = insertApplication(parsed.data);
    await notifyManagers({
      kind: 'Nouvelle candidature',
      summary: `Référence B-${id}\n${parsed.data.first_name} ${parsed.data.last_name}\n${parsed.data.email}\nÉquipes : ${parsed.data.teams.join(', ') || 'non précisées'}\n${config.baseUrl}/admin/candidatures/${id}`,
    });
    flash(req, 'ok', `Votre candidature est enregistrée. Référence B-${id}. Elle sera étudiée par la coordination. Ce message ne vaut pas acceptation.`);
    return res.redirect('/rejoindre#confirmation');
  } catch (error) {
    return next(error);
  }
});

formRouter.post('/contact', formLimiter, async (req, res, next) => {
  try {
    const parsed = parseMessage(req.body);
    if (parsed.spam) {
      flash(req, 'ok', "Votre message est enregistré. Il sera lu par l'équipe de coordination.");
      return res.redirect(req.body.quick === '1' ? '/#confirmation' : '/contact#confirmation');
    }
    if (parsed.errors.length) {
      res.status(422);
      if (req.body.quick === '1') {
        return render(res, 'pages/home', homeView({ form: parsed.data, errors: parsed.errors }));
      }
      return render(res, 'pages/contact', {
        title: "Contact — HOSPITALI'13",
        description: "Contacter le projet HOSPITALI'13 à Marseille.",
        crumbs: [{ href: '/', label: 'Accueil' }, { href: '/contact', label: 'Contact' }],
        contactCategories: CONTACT_CATEGORIES,
        associations: associationsForContact(),
        form: parsed.data,
        errors: parsed.errors,
      });
    }
    const id = insertMessage(parsed.data);
    await notifyManagers({
      kind: 'Nouveau message',
      summary: `Référence C-${id}\n${parsed.data.name}\n${parsed.data.email}\nCatégorie : ${parsed.data.category}\nObjet : ${parsed.data.subject || 'non précisé'}\n${config.baseUrl}/admin/messages/${id}`,
    });
    flash(req, 'ok', `Votre message est enregistré. Référence C-${id}. Il sera lu par l'équipe de coordination.`);
    return res.redirect(req.body.quick === '1' ? '/#confirmation' : '/contact#confirmation');
  } catch (error) {
    return next(error);
  }
});

import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createServer } from 'node:http';

const dir = mkdtempSync(path.join(tmpdir(), 'hospitali-'));
process.env.DB_PATH = path.join(dir, 'test.sqlite');
process.env.UPLOAD_DIR = path.join(dir, 'uploads');
process.env.SESSION_SECRET = 'test-session-secret-32chars-min';
process.env.BASE_URL = 'http://127.0.0.1';
process.env.LOGIN_MAX_ATTEMPTS = '3';
process.env.LOGIN_LIMIT = '30';
process.env.FORM_MAX_PER_HOUR = '40';
process.env.SMTP_HOST = '';

const { createApp } = await import('../server/app.js');
const { getUserByEmail, insertUser, listArticles, getArticle } = await import('../server/db.js');
const bcrypt = (await import('bcryptjs')).default;

const fails = [];
function check(condition, message) {
  if (condition) console.log('OK', message);
  else {
    console.error('FAIL', message);
    fails.push(message);
  }
}

const app = createApp();
const server = createServer(app);
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}`;

function jar() {
  const cookies = new Map();
  return {
    store(response) {
      for (const cookie of response.headers.getSetCookie?.() || []) {
        const pair = cookie.split(';')[0];
        const index = pair.indexOf('=');
        cookies.set(pair.slice(0, index), pair.slice(index + 1));
      }
    },
    header() {
      return [...cookies.entries()].map(([key, value]) => `${key}=${value}`).join('; ');
    },
  };
}

async function request(cookies, urlPath, options = {}) {
  const response = await fetch(base + urlPath, {
    redirect: 'manual',
    ...options,
    headers: { cookie: cookies.header(), ...(options.headers || {}) },
  });
  cookies.store(response);
  const text = await response.text();
  return { response, text };
}

function csrf(html) {
  const match = html.match(/name="_csrf" value="([^"]+)"/);
  return match ? match[1] : '';
}

const publicJar = jar();
const home = await request(publicJar, '/');
check(home.response.status === 200, 'accueil 200');
const visibleHome = home.text.replaceAll('&#39;', "'");
check(visibleHome.includes("HOSPITALI'13 est un projet solidaire marseillais qui rassemble les associations et les citoyens autour d'une ambition commune : offrir aux personnes en situation de précarité un accueil digne, sécurisé et humain."), 'phrase d\'accueil exacte');
check(visibleHome.includes("Un projet porté conjointement par ESPOIR JEUNE13 et TEAM N'JOY."), 'phrase des deux associations');
check(home.text.includes('ACCUEILLIR. PROTÉGER. ACCOMPAGNER.'), 'signature');
check(home.text.includes('Deux associations. Une ambition commune. Une mobilisation collective.'), 'tagline');
check(home.text.includes('ESPOIR JEUNE13') && home.text.includes("TEAM N'JOY"), 'les deux noms');
check(home.text.includes('À venir'), 'compteurs vides à venir');
check(!home.text.includes('href="#"'), 'pas de lien mort #');

const pages = ['/projet', '/espaces', '/espaces/hygiene', '/espaces/espace-femmes', '/journee', '/equipes', '/equipes/sante', '/restauration', '/vestiaire', '/ateliers', '/partenaires', '/actualites', '/besoins', '/rejoindre?equipe=vestiaire', '/soutenir', '/transparence', '/contact', '/confidentialite', '/mentions-legales'];
for (const page of pages) {
  const result = await request(publicJar, page);
  check(result.response.status === 200, `${page} 200`);
}
const day = await request(publicJar, '/journee');
for (const time of ['6h30', '7h30', '8h30', '10h', '12h', '13h30', '16h', '17h', '19h', '20h30', '21h30', '22h']) {
  check(day.text.includes(time), `journée ${time}`);
}
check(day.text.includes('7h30 – 9h') && day.text.includes('Boisson chaude si besoin'), 'tableau des repas séparé');
check(day.text.includes('Des ateliers et des groupes de discussion devront être organisés'), 'phrase ateliers');
const vestiaire = await request(publicJar, '/vestiaire');
for (const item of ['Vêtements pour hommes', 'Vêtements pour femmes', 'Vêtements mixtes', 'Chaussures', 'Sous-vêtements neufs', 'Chaussettes', 'Manteaux et vestes', 'Bonnets, gants et écharpes', 'Sacs et accessoires']) {
  check(vestiaire.text.includes(item), `vestiaire ${item}`);
}
const soutenir = await request(publicJar, '/soutenir');
check(!/carte bancaire|stripe|payer maintenant|numéro de carte/i.test(soutenir.text), 'pas de paiement');
check(soutenir.text.includes("Aucun paiement n'est possible"), 'placeholder financier');
const sante = await request(publicJar, '/espaces/sante');
check(sante.text.includes("n'est pas un établissement de santé"), 'disclaimer santé');
const sitemap = await request(publicJar, '/sitemap.xml');
check(sitemap.text.includes('/projet') && sitemap.text.includes('/espaces/accueil'), 'sitemap');
const robots = await request(publicJar, '/robots.txt');
check(robots.text.includes('Disallow: /admin'), 'robots admin');

const badJoin = await request(publicJar, '/rejoindre', {
  method: 'POST',
  headers: { 'content-type': 'application/x-www-form-urlencoded' },
  body: 'last_name=Test&first_name=Bene&email=a@b.c&consent=1',
});
check(badJoin.response.status === 403, 'candidature sans csrf refusée');

const joinPage = await request(publicJar, '/rejoindre?equipe=hygiene');
check(joinPage.text.includes('value="hygiene"') && joinPage.text.includes('checked'), 'équipe préremplie');
const token = csrf(joinPage.text);
const missing = await request(publicJar, '/rejoindre', {
  method: 'POST',
  headers: { 'content-type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({ _csrf: token, last_name: 'Martin', first_name: 'Léa', email: 'lea@example.org', teams: 'hygiene' }).toString(),
});
check(missing.response.status === 422, 'candidature sans consentement refusée');
const again = await request(publicJar, '/rejoindre');
const sent = await request(publicJar, '/rejoindre', {
  method: 'POST',
  headers: { 'content-type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({
    _csrf: csrf(again.text), last_name: 'Martin', first_name: 'Léa', email: 'lea@example.org',
    teams: 'hygiene', consent: '1', skills: 'écoute',
  }).toString(),
});
check(sent.response.status === 302, 'candidature enregistrée');
const honeypotPage = await request(publicJar, '/contact');
const spam = await request(publicJar, '/contact', {
  method: 'POST',
  headers: { 'content-type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({
    _csrf: csrf(honeypotPage.text), name: 'Bot', email: 'bot@example.org', category: 'informations',
    message: 'message de test assez long', consent: '1', company: 'spam',
  }).toString(),
});
check(spam.response.status === 302, 'honeypot ne casse pas la réponse');

const noAuth = await request(jar(), '/admin/besoins', {
  method: 'POST',
  headers: { accept: 'application/json', 'content-type': 'application/x-www-form-urlencoded' },
  body: '_csrf=no',
});
check(noAuth.response.status === 401 || noAuth.response.status === 403, 'post admin anonyme refusé');

const password = 'Admin-test-pass-12';
insertUser({
  email: 'admin@example.org',
  password_hash: bcrypt.hashSync(password, 12),
  display_name: 'Super test',
  role: 'super_admin',
  active: 1,
});
const admin = jar();
const loginPage = await request(admin, '/admin/connexion');
const login = await request(admin, '/admin/connexion', {
  method: 'POST',
  headers: { 'content-type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({ _csrf: csrf(loginPage.text), email: 'admin@example.org', password }).toString(),
});
check(login.response.status === 302, 'connexion admin');
const dashboard = await request(admin, '/admin');
check(dashboard.response.status === 200 && dashboard.text.includes('Tableau de bord'), 'tableau de bord');
check(!dashboard.text.includes('$2'), 'pas de hash sur le tableau de bord');

const articlePage = await request(admin, '/admin/actualites/nouvelle');
const created = await request(admin, '/admin/actualites', {
  method: 'POST',
  headers: { 'content-type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({
    _csrf: csrf(articlePage.text),
    title: 'Ouverture <script>alert(1)</script>',
    content: '**Bonjour** <img src=x onerror=alert(1)>\n\nTexte de vérification du rendu.',
    status: 'draft',
    category: 'actualites',
    excerpt: '',
  }).toString(),
});
check(created.response.status === 302, 'brouillon créé');
const draft = listArticles().find((item) => item.title.includes('script'));
check(Boolean(draft), 'article en base');
const hidden = await request(publicJar, `/actualites/${draft.slug}`);
check(hidden.response.status === 404, 'brouillon invisible');
const edit = await request(admin, `/admin/actualites/${draft.id}`);
const published = await request(admin, `/admin/actualites/${draft.id}`, {
  method: 'POST',
  headers: { 'content-type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({
    _csrf: csrf(edit.text),
    title: draft.title,
    slug: draft.slug,
    content: draft.content,
    status: 'published',
    category: 'actualites',
    excerpt: 'Chapô public',
  }).toString(),
});
check(published.response.status === 302, 'article publié');
const live = await request(publicJar, `/actualites/${draft.slug}`);
check(live.response.status === 200, 'article public');
check(!live.text.includes('<script>alert'), 'titre échappé');
check(live.text.includes('<strong>Bonjour</strong>'), 'gras autorisé');
check(!live.text.includes('<img') && live.text.includes('&lt;img'), 'html brut retiré');

const usersPage = await request(admin, '/admin/utilisateurs/nouveau');
async function makeUser(email, role, teamId = '') {
  const page = await request(admin, '/admin/utilisateurs/nouveau');
  return request(admin, '/admin/utilisateurs', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      _csrf: csrf(page.text),
      display_name: role,
      email,
      role,
      team_id: teamId,
      password: 'Role-test-pass-12',
      active: '1',
    }).toString(),
  });
}
check((await makeUser('editeur@example.org', 'editor')).response.status === 302, 'éditeur créé');
check((await makeUser('lecteur@example.org', 'viewer')).response.status === 302, 'consultation créée');
const hygiene = (await import('../server/db.js')).getTeam('hygiene');
check((await makeUser('resp@example.org', 'team_lead', String(hygiene.id))).response.status === 302, 'responsable créé');
void usersPage;

async function loginAs(email) {
  const cookies = jar();
  const page = await request(cookies, '/admin/connexion');
  await request(cookies, '/admin/connexion', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ _csrf: csrf(page.text), email, password: 'Role-test-pass-12' }).toString(),
  });
  return cookies;
}
const viewer = await loginAs('lecteur@example.org');
const viewerPost = await request(viewer, '/admin/besoins', {
  method: 'POST',
  headers: { accept: 'application/json', 'content-type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({ _csrf: csrf((await request(viewer, '/admin/besoins')).text), title: 'Intrusion', board: 'dispositif', category: 'materiel' }).toString(),
});
check(viewerPost.response.status === 403, 'consultation ne peut pas créer un besoin');
const viewerPeople = await request(viewer, '/admin/candidatures');
check(viewerPeople.response.status === 403, 'consultation sans candidatures');
const editor = await loginAs('editeur@example.org');
const editorPage = await request(editor, '/admin/actualites');
const editorUsers = await request(editor, '/admin/utilisateurs', {
  method: 'POST',
  headers: { accept: 'application/json', 'content-type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({ _csrf: csrf(editorPage.text), email: 'intrus@example.org', display_name: 'Intrus', role: 'admin', password: 'Role-test-pass-12', active: '1' }).toString(),
});
check(editorUsers.response.status === 403, 'éditeur sans gestion des comptes');
const lead = await loginAs('resp@example.org');
const otherTeam = (await import('../server/db.js')).getTeam('restauration');
const leadEdit = await request(lead, `/admin/equipes/${otherTeam.id}`, {
  method: 'POST',
  headers: { accept: 'application/json', 'content-type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({ _csrf: csrf((await request(lead, `/admin/equipes/${otherTeam.id}`)).text), role_summary: 'modifié' }).toString(),
});
check(leadEdit.response.status === 403, 'responsable bloqué hors de son équipe');
const own = await request(lead, `/admin/equipes/${hygiene.id}`);
check(own.response.status === 200, 'responsable voit son équipe');

const exportAnon = await request(jar(), '/admin/benevoles/export.csv', { headers: { accept: 'application/json' } });
check(exportAnon.response.status === 401 || exportAnon.response.status === 403, 'export anonyme refusé');

const partnerPage = await request(admin, '/admin/partenaires/nouveau');
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const form = new FormData();
form.set('_csrf', csrf(partnerPage.text));
form.set('name', 'Partenaire test');
form.set('category', 'Entreprises');
form.set('description', 'Test');
form.set('status', 'confirme');
form.set('published', '1');
form.set('logo_authorized', '0');
form.set('logo', new File([png], 'logo.png', { type: 'image/png' }));
const partner = await request(admin, '/admin/partenaires', { method: 'POST', body: form });
check(partner.response.status === 302, 'partenaire créé');
const publicPartners = await request(publicJar, '/partenaires');
check(!publicPartners.text.includes('/medias/'), 'logo non autorisé absent du public');
check(publicPartners.text.includes('Partenaire test'), 'nom publié');
check(publicPartners.text.includes('autorisation manquante') || publicPartners.text.includes('Logo non affiché'), 'mention autorisation');

const badFile = new FormData();
const settings = await request(admin, '/admin/reglages');
badFile.set('_csrf', csrf(settings.text));
badFile.set('project_phase', 'developpement');
badFile.set('banner_enabled', '1');
badFile.set('banner_text', settings.text.includes('développement') ? 'Projet en cours' : 'Projet');
badFile.set('logo', new File([Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>')], 'logo.svg', { type: 'image/svg+xml' }));
const rejected = await request(admin, '/admin/reglages', { method: 'POST', body: badFile });
check(rejected.response.status === 302, 'svg refusé sans planter');

const lockedEmail = 'verrou@example.org';
insertUser({
  email: lockedEmail,
  password_hash: bcrypt.hashSync('Bon-mot-de-passe-12', 12),
  display_name: 'Verrou',
  role: 'viewer',
  active: 1,
});
for (let i = 0; i < 3; i += 1) {
  const cookies = jar();
  const page = await request(cookies, '/admin/connexion');
  await request(cookies, '/admin/connexion', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ _csrf: csrf(page.text), email: lockedEmail, password: 'mauvais-mot-de-passe' }).toString(),
  });
}
const lockedUser = getUserByEmail(lockedEmail);
check(Boolean(lockedUser.locked_until), 'compte verrouillé après échecs');

check(draft && getArticle(draft.slug)?.status === 'published', 'statut publié en base');
const css = readFileSync(new URL('../public/css/main.css', import.meta.url), 'utf8');
check(css.includes('#082344') && css.includes('#ff6900'), 'couleurs du projet');
check(!readFileSync(new URL('../public/js/main.js', import.meta.url), 'utf8').includes('SESSION_SECRET'), 'pas de secret dans le JS public');
void writeFileSync;

server.close();
if (fails.length) {
  console.error(`\n${fails.length} échec(s)`);
  process.exit(1);
}
console.log('\nTous les contrôles sont passés.');

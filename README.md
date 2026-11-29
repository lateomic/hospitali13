# HOSPITALI'13

Site du projet solidaire marseillais porté conjointement par **ESPOIR JEUNE13** et **TEAM N'JOY**.

Le projet est **en développement**. Le site ne présente pas un lieu ouvert, des places disponibles ou un service en fonctionnement. Les horaires, espaces et services sont prévisionnels tant que la phase du site reste « en développement ».

## Choix technique

Le site est une application **Node.js (Express)** qui produit du HTML, avec **SQLite** (`node:sqlite`, fourni par Node 22) comme base unique.

Ce choix tient pour un projet associatif :

- un seul processus, un seul fichier de base, des fichiers déposés à côté ;
- aucun compte externe obligatoire pour le faire tourner ;
- sessions, mots de passe hachés (bcrypt), jeton anti-falsification, limitation des tentatives de connexion ;
- rôles contrôlés **côté serveur** ;
- sauvegarde par copie cohérente du fichier SQLite.

Node.js 22.5 ou plus récent est requis. Les pages sont des gabarits EJS : en-tête, pied de page, cartes et formulaires ne sont pas recopiés d'une page à l'autre.

Ce n'est pas une application Supabase. Aucune clé secrète n'est livrée dans le JavaScript public.

## Installation

```bash
npm install
cp .env.example .env
```

Renseigner au minimum `SESSION_SECRET` (32 caractères aléatoires) avant toute mise en ligne.

Créer le premier super administrateur. Le mot de passe n'est pas dans le code.

```bash
HOSPITALI_ADMIN_EMAIL="vous@example.org" \
HOSPITALI_ADMIN_PASSWORD="un-mot-de-passe-long" \
HOSPITALI_ADMIN_NAME="Super administrateur" \
npm run create-admin
```

Le mot de passe doit faire au moins 12 caractères. Relancer avec `--update` remplace le mot de passe de cet e-mail :

```bash
npm run create-admin -- --update
```

Démarrer :

```bash
npm start
```

Le serveur écoute sur `0.0.0.0` et sur `PORT` (3000 si la variable est absente). En local : [http://127.0.0.1:3000](http://127.0.0.1:3000). L'administration est sur `/admin`.

Au démarrage, la base SQLite est créée et remplie si elle n'existe pas encore. Si `HOSPITALI_ADMIN_EMAIL` et `HOSPITALI_ADMIN_PASSWORD` sont définis et qu'aucun compte n'a cet e-mail, le super administrateur est créé. Un compte déjà présent n'est jamais modifié.

## Render

Service web Node.js. Aucune étape de compilation.

- Build command : `npm install`
- Start command : `npm start`
- Node : `engines.node` vaut `>=22.0.0` (Render prend une version 22, nécessaire pour `node:sqlite`).

Variables à définir dans le tableau Render, jamais dans le dépôt :

- `SESSION_SECRET` : 32 caractères aléatoires minimum
- `HOSPITALI_ADMIN_EMAIL` et `HOSPITALI_ADMIN_PASSWORD` (12 caractères minimum)
- `BASE_URL` : l'URL https du service, sans slash final
- `BEHIND_PROXY=1` et `COOKIE_SECURE=1` (activés aussi automatiquement quand Render définit `RENDER=true`)

Le disque d'un service gratuit est éphémère : la base et les fichiers déposés repartent de zéro à chaque redéploiement. Les données ne survivent que si un disque persistant est attaché plus tard sur `data/`.

Au premier démarrage, les espaces, équipes, horaires, repas, besoins et ateliers envisagés sont créés s'ils n'existent pas. Les relances ne réécrasent pas les modifications faites dans l'administration.

```bash
npm test
npm run backup
```

## Configuration

Fichier `.env`, voir `.env.example`.

| Variable | Rôle |
| --- | --- |
| `PORT`, `HOST` | Écoute du serveur |
| `BASE_URL` | URL publique, sans slash final (liens canoniques, sitemap, e-mails) |
| `SESSION_SECRET` | Secret des sessions. Obligatoire en production |
| `DB_PATH` | Fichier SQLite |
| `UPLOAD_DIR` | Images et PDF déposés |
| `BEHIND_PROXY` | `1` derrière Caddy ou nginx |
| `COOKIE_SECURE` | `1` uniquement en HTTPS |
| `SMTP_*`, `NOTIFY_EMAIL` | Notification des responsables |
| `LOGIN_MAX_ATTEMPTS`, `LOGIN_WINDOW_MS`, `LOGIN_LIMIT` | Verrouillage des connexions |
| `FORM_MAX_PER_HOUR` | Plafond des formulaires publics |

Sans `SMTP_HOST` et sans destinataire, **aucun e-mail n'est envoyé**. L'administration l'indique. Les candidatures et messages restent enregistrés. Ce n'est pas un envoi réel déguisé.

## Rôles

Les droits sont vérifiés à chaque requête, pas seulement dans l'écran.

| Rôle | Peut |
| --- | --- |
| Super administrateur | Tout, y compris les comptes super administrateur, la sauvegarde de la base |
| Administrateur | Contenus, candidatures, bénévoles, messages, réglages, comptes (sauf créer un super administrateur) |
| Responsable d'équipe | Son équipe, les candidatures et bénévoles de son équipe |
| Éditeur | Contenus publics : espaces, planning, besoins, ateliers, actualités, documents, partenaires, indicateurs |
| Consultation seule | Lecture des contenus et du tableau de bord, sans données personnelles des candidats et sans export |

Il doit rester au moins un super administrateur actif. On ne peut pas désactiver son propre compte.

## Guide d'administration

Connexion : `/admin/connexion`.

- **Candidatures** : statuts Nouvelle candidature, En cours d'étude, Contact établi, Acceptée, Refusée. Bouton pour créer la fiche bénévole. Suppression possible (droit d'effacement).
- **Bénévoles** : ajout, équipe, statut, export CSV réservé aux administrateurs. Le fichier contient des données personnelles.
- **Équipes** : neuf fiches. Le responsable n'est affiché sur le site que s'il est saisi. Ne pas inventer de nom.
- **Espaces** : dix fiches et galerie. Pas de photo identifiable d'une personne accueillie sans autorisation écrite.
- **Planning** : journée type et repas, séparés. Publier met à jour le site.
- **Besoins** : liste du dispositif et liste alimentaire de la page Restauration. Quantité et priorité vides restent « non précisées ».
- **Ateliers** : envisagé, ou programmé avec une date. Pas de liste nominative de participants.
- **Partenaires** : les deux associations se modifient à part, avec le même formulaire. Un autre partenaire n'affiche son logo que si la case d'autorisation est cochée.
- **Actualités** : brouillon ou publié. L'adresse publique est `/actualites/identifiant`.
- **Documents** : PDF ou image. La charte bénévole et le dossier de présentation apparaissent sur le site quand un fichier de cette catégorie est publié.
- **Messages** : demandes du formulaire de contact.
- **Indicateurs** : un champ vide s'affiche « À venir ». Ne saisir un chiffre que s'il est constaté.
- **Réglages** : bandeau, coordonnées, réseaux, logos, phase du projet, textes restauration et vestiaire, mentions légales.
- **Phase « ouvert »** : réservée au jour où l'accueil est réellement ouvert. Une case de confirmation est exigée.
- **Utilisateurs** et **journal**.
- **Sauvegarde** : téléchargement réservé au super administrateur.

Les textes longs acceptent des paragraphes (ligne vide), des listes (`- item`) et du gras (`**mot**`). Le HTML collé est affiché comme du texte, pas exécuté.

## Ce qui est en place

- Pages publiques demandées, adresses propres, fil d'Ariane, menu, pied de page.
- Formulaires bénévolat et contact enregistrés, avec consentement, honeypot et plafond d'envois.
- Administration des contenus, des personnes et des réglages.
- Données de départ : 10 espaces, 9 équipes, journée type, 5 repas, listes de besoins, ateliers envisagés.
- Comptes, verrouillage, jetons de formulaire, fichiers contrôlés (type réel, pas seulement l'extension).
- `sitemap.xml`, `robots.txt`, titres et descriptions, données structurées d'une ONG.
- Tests de parcours : `npm test`.

## Ce qui reste à configurer

- **E-mails** : `SMTP_*` et `NOTIFY_EMAIL` (ou l'e-mail de contact dans les réglages).
- **Logos** officiels d'HOSPITALI'13, d'ESPOIR JEUNE13 et de TEAM N'JOY. Les emplacements actuels sont provisoires et signalés.
- **Photographies** : remplacer l'illustration d'accueil par une image libre de droits, sans personne accueillie identifiable, ou déposer la photo dans les réglages.
- **Coordonnées** : e-mail, téléphone, adresse, réseaux, éditeur, hébergeur, SIRET ou RNA. Tant qu'ils sont vides, le site affiche « à venir ».
- **Paiement** : aucun. Le don financier en ligne n'existera qu'après validation juridique et fiscale, chez un prestataire. Ne pas brancher une fausse caisse.
- **Hébergement, nom de domaine, HTTPS.**
- **Antivirus** des fichiers déposés : le site vérifie le type, pas les virus.
- **Relecture juridique** de la politique de confidentialité et des mentions avant l'ouverture publique.
- **Chiffres** de bilan : ils restent « à venir » tant qu'ils ne sont pas saisis.

## Mise en production recommandée

Un petit serveur toujours allumé, en France ou dans l'Union européenne, chez un hébergeur type OVH ou Scaleway.

SQLite ne convient pas à une plateforme qui éteint le disque entre deux visites. Un VPS avec un processus Node suffit.

Exemple :

1. Node 22, `npm ci`, fichier `.env` hors du dépôt.
2. `COOKIE_SECURE=1`, `BEHIND_PROXY=1`, `BASE_URL=https://le-domaine`.
3. Caddy ou nginx termine le HTTPS et transmet vers le port de l'application.
4. systemd relance `npm start`.
5. Sauvegarde quotidienne : `npm run backup`, puis copie du dossier `data/backups` et de `data/uploads` vers un autre disque. Ne pas publier ces fichiers.
6. `SESSION_SECRET` long et stable. Le changer déconnecte les administrateurs.

Le fichier `data/hospitali.sqlite` contient les mots de passe hachés et les données des formulaires. Il ne doit pas être servi par le web ni commité.

## Sécurité, en bref

Mots de passe hachés, cookie de session `httpOnly`, jeton sur chaque formulaire, plafond de connexion et verrouillage de compte, rôles côté serveur, pas de liste publique des personnes accueillies, pas de donnée de santé, suppression des candidatures et des messages depuis l'administration. Les durées de conservation proposées sont dans la politique de confidentialité. Elles doivent être validées avec les associations.

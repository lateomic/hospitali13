export const ROLES = [
  ['super_admin', 'Super administrateur'],
  ['admin', 'Administrateur'],
  ['team_lead', "Responsable d'équipe"],
  ['editor', 'Éditeur'],
  ['viewer', 'Consultation seule'],
];

export const CONTACT_CATEGORIES = [
  ['informations', 'Informations générales'],
  ['partenariat', 'Partenariat'],
  ['benevolat', 'Bénévolat'],
  ['don-materiel', 'Don matériel'],
  ['don-alimentaire', 'Don alimentaire'],
  ['presse', 'Presse et communication'],
  ['institutions', 'Institutions'],
  ['autres', 'Autres demandes'],
];

export const APPLICATION_STATUSES = [
  ['nouvelle', 'Nouvelle candidature'],
  ['etude', "En cours d'étude"],
  ['contact', 'Contact établi'],
  ['acceptee', 'Acceptée'],
  ['refusee', 'Refusée'],
];

export const VOLUNTEER_STATUSES = [
  ['actif', 'Actif'],
  ['en_pause', 'En pause'],
  ['inactif', 'Inactif'],
];

export const MESSAGE_STATUSES = [
  ['nouvelle', 'Nouvelle'],
  ['en_cours', 'En cours'],
  ['traitee', 'Traitée'],
];

export const NEED_BOARDS = [
  ['dispositif', 'Besoins du dispositif'],
  ['restauration', 'Besoins alimentaires (restauration)'],
];

export const NEED_CATEGORIES = [
  ['materiel', 'Matériels'],
  ['alimentaire', 'Alimentaires'],
  ['vestimentaire', 'Vestimentaires'],
  ['humain', 'Humains'],
];

export const FOOD_CATEGORIES = [
  ['produits-secs', 'Produits secs'],
  ['conserves', 'Conserves'],
  ['fruits-legumes', 'Fruits et légumes'],
  ['produits-frais', 'Produits frais'],
  ['boissons', 'Boissons'],
  ['hygiene-cuisine', "Produits d'hygiène alimentaire et matériel de cuisine"],
];

export const NEED_STATUSES = [
  ['en_attente', 'En attente'],
  ['urgent', 'Besoin urgent'],
  ['important', 'Besoin important'],
  ['couvert', 'Besoin couvert'],
];

export const PRIORITIES = [
  ['', 'Non définie'],
  ['haute', 'Haute'],
  ['moyenne', 'Moyenne'],
  ['basse', 'Basse'],
];

export const STOCK_STATUSES = [
  ['non_renseigne', 'Non renseigné'],
  ['rupture', 'Rupture signalée'],
  ['faible', 'Stock faible'],
  ['suffisant', 'Stock suffisant'],
];

export const ACCEPTANCE = [
  ['', 'À préciser'],
  ['accepte', 'Don accepté'],
  ['neuf', 'Neuf uniquement'],
  ['refuse', 'Non adapté'],
];

export const SLOT_CATEGORIES = [
  ['organisation', 'Organisation et sécurité'],
  ['restauration', 'Restauration'],
  ['hygiene', 'Hygiène'],
  ['accompagnement', 'Accompagnement'],
  ['activites', 'Activités'],
  ['repos', 'Repos'],
];

export const ACTIVITY_CATEGORIES = [
  ['creatifs', 'Ateliers créatifs'],
  ['collectives', 'Activités collectives'],
  ['discussion', 'Groupes de discussion'],
  ['administratif', 'Accompagnement administratif'],
  ['professionnel', 'Orientation professionnelle'],
  ['numeriques', 'Ateliers numériques'],
  ['droits', 'Accompagnement vers les droits'],
  ['sociales', 'Rencontres et activités sociales'],
];

export const ACTIVITY_STATUSES = [
  ['envisaged', 'Envisagé'],
  ['programmed', 'Programmé'],
];

export const ARTICLE_CATEGORIES = [
  ['actualites', 'Actualités'],
  ['annonces', 'Annonces'],
  ['evenements', 'Événements'],
  ['appels', 'Appels aux bénévoles'],
  ['comptes-rendus', 'Comptes rendus'],
];

export const DOCUMENT_CATEGORIES = [
  ['bilan', "Bilans d'activité"],
  ['financier', 'Documents financiers'],
  ['impact', "Rapports d'impact"],
  ['officiel', 'Documents officiels'],
  ['charte', 'Charte du bénévole'],
  ['dossier', 'Dossier de présentation'],
  ['autre', 'Autres documents'],
];

export const PARTNER_CATEGORIES = [
  'Associations',
  'Entreprises',
  'Institutions',
  'Collectivités',
  'Commerçants',
  'Professionnels',
  'Établissements de formation',
];

export const PARTNER_STATUSES = [
  ['en_attente', 'En attente de confirmation'],
  ['confirme', 'Confirmé'],
  ['inactif', 'Inactif'],
];

export const INDICATORS = [
  ['benevoles_mobilises', 'Bénévoles mobilisés'],
  ['associations_engagees', 'Associations engagées'],
  ['partenaires', 'Partenaires'],
  ['repas_distribues', 'Repas distribués'],
  ['personnes_accompagnees', 'Personnes accompagnées'],
  ['vetements_distribues', 'Vêtements distribués'],
  ['actions_organisees', 'Actions organisées'],
  ['ateliers_realises', 'Ateliers réalisés'],
];

export const SETTING_KEYS = [
  'banner_enabled',
  'banner_text',
  'banner_link',
  'project_phase',
  'status_line',
  'contact_email',
  'contact_phone',
  'contact_address',
  'social_facebook',
  'social_instagram',
  'social_linkedin',
  'social_youtube',
  'logo_hospitali',
  'hero_image',
  'hero_image_alt',
  'legal_editor',
  'legal_host',
  'legal_director',
  'legal_siret',
  'privacy_email',
  'food_info',
  'vestiaire_deposit',
  'vestiaire_refused',
  'seeded',
];

export const VALUES = [
  ['Solidarité', 'Agir ensemble, associations et citoyens.'],
  ['Dignité', "Un accueil qui ne réduit personne à sa situation."],
  ['Respect', 'Des personnes, de leur parole et de leur intimité.'],
  ['Écoute', "Prendre le temps avant d'orienter."],
  ['Bienveillance', 'Un cadre à la fois clair et humain.'],
  ['Engagement', 'Tenir ce qui est annoncé, sans promesse vide.'],
  ['Inclusion', "Accueillir sans mise à l'écart humiliante."],
  ['Entraide', 'La participation de chacune et chacun, à sa mesure.'],
  ['Responsabilité', 'Des rôles identifiés et des données protégées.'],
  ['Transparence', 'Dire ce qui est prévu, ce qui est fait, ce qui reste à confirmer.'],
];

export const OBJECTIVES = [
  'Hébergement sécurisé',
  "Accès à l'hygiène",
  'Restauration quotidienne',
  'Vêtements et produits de première nécessité',
  'Espaces de repos',
  'Accès aux soins et aux droits',
  'Accompagnement social et administratif',
  "Lutter contre l'isolement",
  'Recréer du lien social',
  'Activités et ateliers collectifs',
  'Fédérer les associations',
  "Favoriser l'autonomie et l'orientation vers des solutions durables",
];

export const HERO_TEXT = "HOSPITALI'13 est un projet solidaire marseillais qui rassemble les associations et les citoyens autour d'une ambition commune : offrir aux personnes en situation de précarité un accueil digne, sécurisé et humain.";

export const PORTERS_TEXT = "Un projet porté conjointement par ESPOIR JEUNE13 et TEAM N'JOY.";

export const SIGNATURE = 'ACCUEILLIR. PROTÉGER. ACCOMPAGNER.';

export const FOOTER_TAGLINE = 'Deux associations. Une ambition commune. Une mobilisation collective.';

export const DAY_NOTE = "Des ateliers et des groupes de discussion devront être organisés afin de rythmer les journées, de favoriser les échanges, de renforcer le lien social et de contribuer au bien-être des personnes accueillies.";

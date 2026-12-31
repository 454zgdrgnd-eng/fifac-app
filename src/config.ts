/**
 * Réglages de l'appli FIFAC.
 *
 * Les clés Supabase se mettent dans le fichier `.env` (voir `.env.example`).
 * Tant qu'elles sont vides, l'appli tourne en MODE DÉMO avec des données fictives.
 */
export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

export const DEMO_MODE = !SUPABASE_URL || !SUPABASE_ANON_KEY;

/**
 * Compte de vérification d'Apple (App Review / TestFlight) : il ne peut pas recevoir de code par e-mail,
 * il se connecte donc avec un mot de passe. Le compte est créé à la main dans Supabase.
 */
export const REVIEW_EMAIL = (process.env.EXPO_PUBLIC_REVIEW_EMAIL ?? 'review@lafifac.app').trim().toLowerCase();

/** Hors ligne : « reel » = vraies données FIFAC connues, « demo » = données fictives complètes (pour tester). */
export const DATASET: 'reel' | 'demo' = process.env.EXPO_PUBLIC_DATASET === 'demo' ? 'demo' : 'reel';

/** Lien de la chaîne Twitch FIFAC (laisser vide pour masquer le bouton). */
export const TWITCH_URL = process.env.EXPO_PUBLIC_TWITCH_URL || 'https://www.twitch.tv/lafifac';

/** Lien de paiement de la FIFAC (Revolut). */
export const PAYMENT_URL = process.env.EXPO_PUBLIC_PAYMENT_URL || 'https://revolut.me/rayanwyyw';
/** Coordonnées de paiement par défaut (le Président peut les changer dans son espace). */
export const PAY_DEFAULTS = {
  holder: 'Rayan Wehbi',
  iban: 'FR7628233000015175411330578',
  wero_url: 'https://share.wero-wallet.eu/p/1/c/3qkBf7TpTA',
  revolut_url: PAYMENT_URL,
};

/** Lien de la politique de confidentialité (obligatoire pour l'App Store). */
/** Lien de l'app sur l'App Store (à remplir une fois publiée). */
/** Contact de la FIFAC (demande de code d'invitation, données personnelles…). */
export const CONTACT_EMAIL = 'Lafifac1@gmail.com';
/** Android, en attendant le Play Store : lien de téléchargement de la dernière version (vide = demander au président). */
export const ANDROID_DOWNLOAD_URL = process.env.EXPO_PUBLIC_ANDROID_URL || '';
export const APP_STORE_URL = process.env.EXPO_PUBLIC_APP_STORE_URL || 'https://apps.apple.com/app/fifac/id6848370566';

export const PRIVACY_URL = process.env.EXPO_PUBLIC_PRIVACY_URL ?? '';

/** Nom complet de l'association (affiché sous le logo). */

/** Page de dons de la FIFAC (HelloAsso…), ouverte dans Safari. Laisser vide pour masquer le bouton « Soutenir la FIFAC ». */
export const DONATION_URL = process.env.EXPO_PUBLIC_DONATION_URL ?? '';

/** Critères du Hall of Fame FIFAC (il faut remplir les trois). */
export const HALL_OF_FAME = {
  titles: 5, // compétitions remportées (Coupe du Monde, Ligue des Champions, Copa Karim…)
  awards: 5, // récompenses individuelles (Soulier d'or, MVP de la finale, meilleur gardien, meilleur défenseur)
  weekly: 12, // sélections dans l'équipe de la semaine
};

/** Mots refusés dans les commentaires (filtre simple, à compléter). */
export const BANNED_WORDS = ['connard', 'connasse', 'pute', 'salope', 'enculé', 'encule', 'fdp', 'ntm', 'nique', 'batard', 'bâtard', 'pd'];

/** Saison en cours (pour le Ballon d'Or, la Main d'or et le Soulier d'or). */
export const SEASON = { label: '2026-2027', start: '2026-09-01', end: '2027-08-31' };

/** Barème des points de la course au Ballon d'Or (modifiable). */
/**
 * Barème du classement de la saison (Ballon d'Or), repris de la feuille « Classement FIFAC ».
 * Les points servent au classement mais ne sont jamais affichés dans l'appli.
 */
export const BALLON_DOR_POINTS = {
  participation: 1, // par tournoi joué
  win: 3, // victoire de l'équipe
  draw: 1, // nul (tirs au but compris)
  cleanSheet: 1, // clean sheet de toute l'équipe
  goal: 1, // but marqué
  motm: 2, // homme du match
  defenderMotm: 1, // défenseur du match (privé)
  keeperMotm: 1, // gardien du match (privé)
  keeperCleanSheet: 2, // clean sheet du gardien, en plus du +1 d'équipe (privé)
  semi: 3, // demi-finaliste
  finalist: 6, // finaliste
  champion: 10, // champion
  award: 4, // Soulier d'or, meilleur gardien, meilleur défenseur…
  mvpFinal: 5, // MVP de la finale
  groupWinner: 3, // 1er de poule (qualifié direct)
  weekly: 3, // sélection dans l'équipe de la semaine (fives)
  monthly: 4, // joueur du mois ou gardien du mois
  // Sélection FIFAC (Euro 2027…) : les buts n'y comptent pas, la convocation oui
  selected: 4, // convoqué (équipe A ou B) et présence confirmée
  reserve: 1, // réserviste qui a confirmé
  selectionWin: 2, // victoire de la sélection (joueurs convoqués)
  selectionMotm: 3, // homme du match en sélection
};

/** Main d'or : classement des gardiens de la saison (points jamais affichés). */
export const MAIN_DOR_POINTS = {
  keeperCleanSheet: 3, // clean sheet en tant que gardien
  keeperMotm: 2, // gardien du match (privé)
  keeperAward: 5, // meilleur gardien d'un tournoi
  weeklyKeeper: 2, // gardien de l'équipe de la semaine
  keeperOfMonth: 5, // gardien du mois
  champion: 2, // titre
  // Sélection FIFAC, pour les gardiens (mêmes valeurs que le Ballon d'Or)
  selected: 4,
  reserve: 1,
  selectionWin: 2,
  selectionMotm: 3,
};

/** Classement général toutes saisons, barème du site FIFAC (points jamais affichés). */
export const ALL_TIME_POINTS = {
  cdm: 100, // Coupe du Monde remportée
  ldc: 90, // Ligue des Champions remportée
  other: 15, // autre tournoi remporté (8 contre 8…)
  ballonDor: [100, 90, 80], // Ballon d'Or : 1er, 2e, 3e
  seasonAward: 60, // Soulier d'or ou meilleur gardien de la saison
  award: 40, // récompense de tournoi (Soulier d'or, meilleur gardien, défenseur, passeur)
  mvpFinal: 25,
  coach: 15,
};

/** FIFAC Manager */
export const MANAGER = {
  budget: 500, // pièces par manager pour le mercato
  minManagers: 5,
  maxManagers: 10,
  squadMin: 5,
  squadMax: 8,
  freeSigningPrice: 1, // prix de départ d'un joueur libre aux enchères du mercato d'hiver
  /** Pièces gagnées à chaque duel. */
  coins: { win: 100, draw: 40, loss: 15 },
  /** Nouvelle carte révélée : enchères de 24 h dans chaque ligue, à partir de ce prix. */
  dropHours: 24,
  dropStart: { classique: 50, rare: 150, legendaire: 400 },
  /** Mercato d'hiver : s'ouvre tout seul après la phase aller, pour 7 jours. */
  transferDays: 7,
};

/** Pronostics : points */
export const PRONO_POINTS = { exact: 3, outcome: 1 };

/**
 * Version de cette appli (date du lot, AAAAMMJJ). Supabase garde la version minimale (data_versions « min_app ») :
 * un ancien build plus vieux que ça affiche « Nouvelle version disponible ».
 */
export const APP_VERSION = 20261231;

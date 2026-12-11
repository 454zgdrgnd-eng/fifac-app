/**
 * Réglages de l'appli FIFAC.
 *
 * Les clés Supabase se mettent dans le fichier `.env` (voir `.env.example`).
 * Tant qu'elles sont vides, l'appli tourne en MODE DÉMO avec des données fictives.
 */
export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

export const DEMO_MODE = !SUPABASE_URL || !SUPABASE_ANON_KEY;

/** Lien de la chaîne Twitch FIFAC (laisser vide pour masquer le bouton). */
export const TWITCH_URL = process.env.EXPO_PUBLIC_TWITCH_URL || 'https://www.twitch.tv/lafifac';

/** Lien de la politique de confidentialité (obligatoire pour l'App Store). */
export const PRIVACY_URL = process.env.EXPO_PUBLIC_PRIVACY_URL ?? '';

export const SLOGAN = 'Foot Sans Filtre';

/** Critères du Hall of Fame FIFAC (il faut remplir les trois). */
export const HALL_OF_FAME = {
  titles: 5, // compétitions remportées (Coupe du Monde, Ligue des Champions, Copa Karim…)
  awards: 5, // récompenses individuelles (Soulier d'or, MVP de la finale, meilleur gardien, meilleur défenseur)
  weekly: 12, // sélections dans l'équipe de la semaine
};

/** Mots refusés dans les commentaires (filtre simple, à compléter). */
export const BANNED_WORDS = ['connard', 'connasse', 'pute', 'salope', 'enculé', 'encule', 'fdp', 'ntm', 'nique', 'batard', 'bâtard', 'pd'];

import type { CardType } from './types';

/**
 * Les cartes spéciales FIFAC. Elles sont données automatiquement (équipe de la semaine, joueur du mois,
 * champion, récompenses de tournoi, sélection, fin de saison) et leur note suit la note de base du joueur.
 */
export type CardKind =
  | 'totw'
  | 'potm'
  | 'gotm'
  | 'champion'
  | 'champion_monde'
  | 'soulier_or'
  | 'meilleur_gardien'
  | 'meilleur_defenseur'
  | 'meilleur_passeur'
  | 'mvp_finale'
  | 'selection'
  | 'toty'
  | 'soulier_saison'
  | 'main_or'
  | 'ballon_bronze'
  | 'ballon_argent'
  | 'ballon_or'
  | 'custom';

/** Les cartes ne remontent pas l'historique : seulement ce qui se passe depuis le lancement de l'appli. */
export const CARDS_SINCE = '2026-12-15';
/** Cartes gagnées avant cette date : déjà visibles. Après : le Président les révèle (ou les ignore). */
export const REVEAL_SINCE = '2026-12-18';

/**
 * Apparence d'une carte spéciale :
 * - dark : fond sombre, cadre et écritures or ;
 * - color : fond coloré, cadre argent, écritures blanches ;
 * - light : fond clair et métallique (Ballon d'Or, Main d'or…), écritures foncées.
 */
export type CardLook = { style: 'dark' | 'color' | 'light'; color: string; ink?: string; frame?: [string, string, string, string] };

export interface CardKindInfo {
  name: string; // « Équipe de la semaine »
  badge: string; // « TOTW »
  sub: string; // « TEAM OF\nTHE WEEK »
  icon: string; // Ionicons
  bonus: number; // points ajoutés à la note de base
  sort: number; // ordre dans la collection (le plus prestigieux d'abord)
  look: CardLook;
  /** Reflet animé : la carte qui sort du lot (Ballon d'Or). */
  shine?: boolean;
}

const GOLD_FRAME: [string, string, string, string] = ['#FFF0B5', '#B8862B', '#F7D77A', '#7A5714'];

export const CARD_KINDS: Record<CardKind, CardKindInfo> = {
  ballon_or: {
    name: "Ballon d'Or",
    badge: "BALLON D'OR",
    sub: '',
    icon: 'football',
    bonus: 6,
    sort: 1,
    look: { style: 'light', color: '#F6D46A', ink: '#3F2A00', frame: ['#FFFBE6', '#C9961F', '#FFF1B8', '#8A5E0C'] },
    shine: true,
  },
  ballon_argent: {
    name: "Ballon d'Argent",
    badge: "BALLON D'ARGENT",
    sub: '',
    icon: 'football',
    bonus: 4,
    sort: 2,
    look: { style: 'light', color: '#DDE3EA', ink: '#2B3440', frame: ['#FFFFFF', '#8A96A5', '#F1F4F8', '#55606E'] },
  },
  ballon_bronze: {
    name: 'Ballon de Bronze',
    badge: 'BALLON DE BRONZE',
    sub: '',
    icon: 'football',
    bonus: 3,
    sort: 3,
    look: { style: 'light', color: '#D9965A', ink: '#3A1C06', frame: ['#F7D3B0', '#9A5624', '#E8B486', '#6A3410'] },
  },
  main_or: {
    name: "Main d'or",
    badge: "MAIN D'OR",
    sub: '',
    icon: 'hand-left',
    bonus: 6,
    sort: 4,
    look: { style: 'light', color: '#E8EDF2', ink: '#6B4A0C', frame: GOLD_FRAME },
  },
  soulier_saison: {
    name: "Soulier d'or de la saison",
    badge: "SOULIER D'OR",
    sub: 'DE LA SAISON',
    icon: 'footsteps',
    bonus: 5,
    sort: 5,
    look: { style: 'dark', color: '#6B3300', ink: '#FFD9A0', frame: GOLD_FRAME },
  },
  toty: {
    name: 'Team of the Year',
    badge: 'TOTY',
    sub: 'TEAM OF\nTHE YEAR',
    icon: 'planet',
    bonus: 5,
    sort: 6,
    look: { style: 'dark', color: '#071A3D', ink: '#E9C46A', frame: GOLD_FRAME },
  },
  champion_monde: {
    name: 'Champion du monde',
    badge: 'WORLD',
    sub: 'CHAMPION',
    icon: 'earth',
    bonus: 5,
    sort: 7,
    look: { style: 'dark', color: '#063B2C', ink: '#F3D27A', frame: GOLD_FRAME },
  },
  champion: {
    name: 'Champion',
    badge: 'CHAMP',
    sub: 'CHAMPION',
    icon: 'trophy',
    bonus: 3,
    sort: 8,
    look: { style: 'dark', color: '#8A1C1C', ink: '#FFE3A3', frame: GOLD_FRAME },
  },
  mvp_finale: {
    name: 'MVP de la finale',
    badge: 'MVP',
    sub: 'FINALE',
    icon: 'flame',
    bonus: 3,
    sort: 9,
    look: { style: 'color', color: '#6B0F3A' },
  },
  soulier_or: {
    name: "Soulier d'or",
    badge: 'SOULIER',
    sub: "SOULIER D'OR",
    icon: 'footsteps',
    bonus: 3,
    sort: 10,
    look: { style: 'dark', color: '#6B3300', ink: '#FFD9A0', frame: GOLD_FRAME },
  },
  meilleur_gardien: {
    name: 'Meilleur gardien',
    badge: 'GANT',
    sub: 'MEILLEUR\nGARDIEN',
    icon: 'hand-left',
    bonus: 3,
    sort: 11,
    look: { style: 'color', color: '#0F4C4C' },
  },
  meilleur_defenseur: {
    name: 'Meilleur défenseur',
    badge: 'DEF',
    sub: 'MEILLEUR\nDÉFENSEUR',
    icon: 'shield',
    bonus: 3,
    sort: 12,
    look: { style: 'color', color: '#2E3A46' },
  },
  meilleur_passeur: {
    name: 'Meilleur passeur',
    badge: 'PASS',
    sub: 'MEILLEUR\nPASSEUR',
    icon: 'git-network',
    bonus: 3,
    sort: 13,
    look: { style: 'color', color: '#0E5A73' },
  },
  potm: {
    name: 'Joueur du mois',
    badge: 'POTM',
    sub: 'PLAYER OF\nTHE MONTH',
    icon: 'star',
    bonus: 4,
    sort: 14,
    look: { style: 'color', color: '#0B3A9E' },
  },
  gotm: {
    name: 'Gardien du mois',
    badge: 'GOTM',
    sub: 'GOALKEEPER\nOF THE MONTH',
    icon: 'hand-left',
    bonus: 4,
    sort: 15,
    look: { style: 'color', color: '#4A1D8F' },
  },
  selection: {
    name: 'Sélection',
    badge: 'SÉLEC',
    sub: 'SÉLECTION\nFIFAC',
    icon: 'flag',
    bonus: 2,
    sort: 16,
    look: { style: 'color', color: '#1B2A6B' },
  },
  totw: {
    name: 'Équipe de la semaine',
    badge: 'TOTW',
    sub: 'TEAM OF\nTHE WEEK',
    icon: 'people',
    bonus: 2,
    sort: 17,
    look: { style: 'dark', color: '#141312', ink: '#F2CF76', frame: GOLD_FRAME },
  },
  custom: {
    name: 'Carte spéciale',
    badge: 'SPÉCIALE',
    sub: '',
    icon: 'sparkles',
    bonus: 2,
    sort: 30,
    look: { style: 'color', color: '#5B2C83' },
  },
};

/** Une carte gagnée par un joueur. */
export interface EarnedCard {
  id: string;
  kind: CardKind;
  /** « Semaine du 17 déc. », « Décembre 2026 », « Copa Karim 2027 », « Saison 2025 ». */
  period: string;
  /** Pour le tri (la plus récente d'abord dans chaque type). */
  at: string;
  /** Rang du podium (Ballon d'Or). */
  rank?: number;
  /** Carte exceptionnelle donnée à la main : son type (nom, couleur, icône). */
  custom?: CardType | null;
  photo?: string | null;
  /** Identifiant de la révélation : « clé du joueur|id de la carte ». */
  revealKey?: string;
  /** visible (révélée), en attente (le Président doit la révéler) ou ignorée. */
  status?: 'revealed' | 'pending' | 'ignored';
}

/** Ligne de révélation d'une carte (président). */
export interface CardReveal {
  id: string;
  status: 'revealed' | 'ignored' | null;
  photo_url: string | null;
  revealed_at: string | null;
}

/** Une carte est-elle visible sans révélation ? (cartes d'avant les révélations, et saison 2025) */
export const autoRevealed = (c: EarnedCard) => c.kind !== 'potm' && c.kind !== 'gotm' && c.at.slice(0, 10) < REVEAL_SINCE;

/** Note d'une carte spéciale : la note de base du joueur + le bonus du type (99 maximum). */
export const cardRating = (base: number, kind: CardKind) => Math.min(99, base + CARD_KINDS[kind].bonus);

/** Ancien type de carte (donnée à la main) → type automatique quand il existe. */
export const kindOfType = (typeId: string): CardKind =>
  (({ semaine: 'totw', joueur_mois: 'potm', gardien_mois: 'gotm', mvp_finale: 'mvp_finale' }) as Record<string, CardKind>)[typeId] ??
  'custom';

/** Rang en toutes lettres : 1er, 2e, 3e. */
export const rankLabel = (n: number) => (n === 1 ? '1ER' : `${n}E`);

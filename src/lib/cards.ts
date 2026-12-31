import type { TemplateId } from './card-templates';

/**
 * Les cartes FIFAC : 24 modèles rangés en 7 familles.
 * - Préparées toutes seules puis révélées par le Président : TOTW, POTM, GOTM, Première sélection.
 * - Données à la main par le Président (à une ou plusieurs personnes) : toutes les autres.
 * - Carte de base : or classique, ou Président / Orga / Arbitre pour ceux qui ont ce rôle.
 */
export type CardKind =
  | 'base'
  | 'president'
  | 'orga'
  | 'arbitre'
  | 'motm'
  | 'totw'
  | 'potm'
  | 'gotm'
  | 'coupe_du_monde'
  | 'ligue_des_champions'
  | 'euro'
  | 'copa_karim'
  | 'toty'
  | 'ballon_or'
  | 'soulier_or'
  | 'main_or'
  | 'revelation'
  | 'premiere_selection'
  | 'flashback'
  | 'end_of_era'
  | 'icone'
  | 'hall_of_fame'
  | 'legende'
  | 'goat';

export type CardFamily = 'identite' | 'performance' | 'competition' | 'annuelle' | 'carriere' | 'heritage' | 'ultime';
/** Mise en scène à l'ouverture du pack. */
export type CardTier = 'classique' | 'rare' | 'legendaire';

export const FAMILIES: { id: CardFamily; title: string; emoji: string; seasonal: boolean }[] = [
  { id: 'ultime', title: 'Carte ultime', emoji: '🐐', seasonal: false },
  { id: 'heritage', title: 'Héritage', emoji: '🏛️', seasonal: false },
  { id: 'annuelle', title: 'Excellence annuelle', emoji: '💎', seasonal: true },
  { id: 'competition', title: 'Compétition', emoji: '🏆', seasonal: true },
  { id: 'performance', title: 'Performance', emoji: '⚡', seasonal: true },
  { id: 'carriere', title: 'Carrière', emoji: '🇫🇷', seasonal: false },
  { id: 'identite', title: 'Identité', emoji: '🪪', seasonal: false },
];

export interface CardKindInfo {
  name: string; // « Équipe de la semaine »
  short: string; // indice affiché à l'ouverture du pack : « TOTW »
  family: CardFamily;
  tier: CardTier;
  template: TemplateId;
  color: string; // couleur du pack et des faisceaux
  /** Préparée toute seule (sinon donnée à la main). */
  auto?: boolean;
  /** Le mois est écrit sur la carte. */
  monthly?: boolean;
}

export const CARD_KINDS: Record<CardKind, CardKindInfo> = {
  goat: { name: 'GOAT', short: 'GOAT', family: 'ultime', tier: 'legendaire', template: 'goat', color: '#E8E8E8' },
  icone: { name: 'Icône', short: 'ICÔNE', family: 'heritage', tier: 'legendaire', template: 'icone', color: '#F4E6B8' },
  hall_of_fame: {
    name: 'Hall of Fame',
    short: 'HALL OF FAME',
    family: 'heritage',
    tier: 'legendaire',
    template: 'hall-of-fame',
    color: '#B36BFF',
  },
  legende: { name: 'Légende', short: 'LÉGENDE', family: 'heritage', tier: 'legendaire', template: 'legende', color: '#F5B935' },
  ballon_or: {
    name: "Ballon d'Or",
    short: "BALLON D'OR",
    family: 'annuelle',
    tier: 'legendaire',
    template: 'ballon-d-or',
    color: '#F5C451',
  },
  toty: { name: 'Team of the Year', short: 'TOTY', family: 'annuelle', tier: 'legendaire', template: 'toty', color: '#4C7DFF' },
  main_or: { name: "Main d'Or", short: "MAIN D'OR", family: 'annuelle', tier: 'legendaire', template: 'main-d-or', color: '#2FE0C8' },
  soulier_or: {
    name: "Soulier d'Or",
    short: "SOULIER D'OR",
    family: 'annuelle',
    tier: 'legendaire',
    template: 'soulier-d-or',
    color: '#FF4D3D',
  },
  revelation: {
    name: "Révélation de l'année",
    short: 'RÉVÉLATION',
    family: 'annuelle',
    tier: 'rare',
    template: 'revelation',
    color: '#B86BFF',
  },
  coupe_du_monde: {
    name: 'Coupe du Monde',
    short: 'COUPE DU MONDE',
    family: 'competition',
    tier: 'rare',
    template: 'coupe-du-monde',
    color: '#2FBF6B',
  },
  ligue_des_champions: {
    name: 'Ligue des Champions',
    short: 'LIGUE DES CHAMPIONS',
    family: 'competition',
    tier: 'rare',
    template: 'ligue-des-champions',
    color: '#5C8DFF',
  },
  euro: { name: 'Euro', short: 'EURO', family: 'competition', tier: 'rare', template: 'euro', color: '#3D9BFF' },
  copa_karim: { name: 'Copa Karim', short: 'COPA KARIM', family: 'competition', tier: 'rare', template: 'copa-karim', color: '#E0445E' },
  potm: {
    name: 'Joueur du mois',
    short: 'POTM',
    family: 'performance',
    tier: 'rare',
    template: 'potm',
    color: '#3D8BFF',
    auto: true,
    monthly: true,
  },
  gotm: {
    name: 'Gardien du mois',
    short: 'GOTM',
    family: 'performance',
    tier: 'rare',
    template: 'gotm',
    color: '#B455FF',
    auto: true,
    monthly: true,
  },
  motm: { name: 'Homme du match', short: 'MOTM', family: 'performance', tier: 'rare', template: 'motm', color: '#FF7A2E' },
  totw: {
    name: 'Équipe de la semaine',
    short: 'TOTW',
    family: 'performance',
    tier: 'classique',
    template: 'totw',
    color: '#E9B949',
    auto: true,
  },
  premiere_selection: {
    name: 'Première sélection',
    short: 'PREMIÈRE SÉLECTION',
    family: 'carriere',
    tier: 'classique',
    template: 'selection',
    color: '#4F7BFF',
    auto: true,
  },
  flashback: { name: 'Flashback', short: 'FLASHBACK', family: 'carriere', tier: 'rare', template: 'flashback', color: '#3FE0C0' },
  end_of_era: {
    name: 'End of an Era',
    short: 'END OF AN ERA',
    family: 'carriere',
    tier: 'legendaire',
    template: 'end-of-an-era',
    color: '#E08A5C',
  },
  president: {
    name: 'Président',
    short: 'PRÉSIDENT',
    family: 'identite',
    tier: 'rare',
    template: 'president',
    color: '#D9A55A',
    auto: true,
  },
  orga: { name: 'Orga FIFAC', short: 'ORGA FIFAC', family: 'identite', tier: 'rare', template: 'orga-fifac', color: '#C97B4F', auto: true },
  arbitre: { name: 'Arbitre', short: 'ARBITRE', family: 'identite', tier: 'rare', template: 'arbitre', color: '#F2D23C' },
  base: { name: 'Carte or', short: 'FIFAC', family: 'identite', tier: 'classique', template: 'base', color: '#E9C25A', auto: true },
};

/** Ordre d'affichage : familles, puis prestige. */
export const KIND_ORDER = (Object.keys(CARD_KINDS) as CardKind[]).sort(
  (a, b) => FAMILIES.findIndex((f) => f.id === CARD_KINDS[a].family) - FAMILIES.findIndex((f) => f.id === CARD_KINDS[b].family),
);

/** Cartes que le Président donne à la main. */
export const MANUAL_KINDS = KIND_ORDER.filter((k) => !CARD_KINDS[k].auto);

/** Cartes qui restent à vie sur le profil (les autres repartent à zéro à chaque saison). */
export const isPermanent = (k: CardKind) => !FAMILIES.find((f) => f.id === CARD_KINDS[k].family)?.seasonal;

/** Carte de base qui remplace l'or classique (rôle). */
export const IDENTITY_KINDS: CardKind[] = ['president', 'orga', 'arbitre'];

/** Les cartes ne remontent pas l'historique : seulement ce qui se passe depuis le lancement de l'appli. */
export const CARDS_SINCE = '2026-12-15';
/** Cartes gagnées avant cette date : déjà visibles. Après : le Président les révèle (ou les ignore). */
export const REVEAL_SINCE = '2026-12-18';

/** Une carte gagnée par un joueur. */
export interface EarnedCard {
  /** Identifiant unique de cette carte (sert aussi au marché de FIFAC Manager). */
  uid: string;
  kind: CardKind;
  /** Mois écrit sur la carte (POTM, GOTM), sinon vide. */
  period: string | null;
  /** Repère lisible pour le Président : « Semaine du 17 déc. », « Euro »… */
  label: string;
  /** Date où la carte a été gagnée (sert à la ranger dans sa saison). */
  at: string;
  revealedAt: string | null;
  /** Note et stats de cette version (sinon celles de la carte or). */
  rating: number | null;
  stats: number[] | null;
  photo?: string | null;
  status: 'revealed' | 'pending' | 'ignored';
  /** auto : préparée toute seule (révélation dans card_reveals) ; manual : donnée à la main (card_awards). */
  source: 'auto' | 'manual';
  /** GOAT : fin du règne (une seule personne à la fois). */
  endedAt?: string | null;
  /** Saison de la carte. */
  season: number | null;
}

/** Ligne de révélation d'une carte préparée toute seule. */
export interface CardReveal {
  id: string;
  status: 'revealed' | 'ignored' | null;
  photo_url: string | null;
  revealed_at: string | null;
  rating?: number | null;
  stats?: number[] | null;
}

/** Carte donnée à la main par le Président. */
export interface CardAward {
  id: string;
  kind: CardKind;
  player_key: string;
  player_name: string;
  period: string | null;
  rating: number | null;
  stats: number[] | null;
  photo_url: string | null;
  status: 'pending' | 'revealed';
  ended_at: string | null;
  created_at: string;
  revealed_at: string | null;
}

export interface CardSeason {
  id: number;
  label: string;
  started_at: string;
  ended_at: string | null;
}

/** Une carte préparée toute seule est-elle visible sans révélation ? (cartes d'avant les révélations) */
export const autoRevealed = (kind: CardKind, at: string) => kind === 'totw' && at.slice(0, 10) < REVEAL_SINCE;

/** Saison d'une date (la première saison prend tout ce qui précède). */
export function seasonOf(at: string, seasons: CardSeason[]): number | null {
  if (!seasons.length) return null;
  const t = new Date(at).getTime();
  const sorted = [...seasons].sort((a, b) => (a.started_at < b.started_at ? -1 : 1));
  for (let i = sorted.length - 1; i >= 0; i--) if (t >= new Date(sorted[i].started_at).getTime()) return sorted[i].id;
  return sorted[0].id;
}

/** Saison en cours (pas encore clôturée). */
export const currentSeason = (seasons: CardSeason[]) =>
  [...seasons].sort((a, b) => (a.started_at < b.started_at ? 1 : -1)).find((s) => !s.ended_at) ?? null;

/** Poste façon FUT (en français). */
export function shortPosition(p: string | null | undefined, kind?: CardKind) {
  if (kind === 'arbitre') return 'ARB';
  switch ((p ?? '').toLowerCase()) {
    case 'gardien':
      return 'GB';
    case 'défenseur':
    case 'defenseur':
      return 'DÉF';
    case 'milieu':
      return 'MIL';
    case 'attaquant':
      return 'ATT';
    default:
      return p ? p.slice(0, 3).toUpperCase() : '';
  }
}

/** Intitulés des 6 stats, en français : joueur, gardien ou arbitre. */
export function statLabels(position: string | null | undefined, kind?: CardKind) {
  if (kind === 'arbitre') return ['DÉC', 'AUT', 'JAU', 'ROU', 'PHY', 'ACH'];
  // En français : Vitesse, Tir, Passe, Dribble, Défense, Physique (gardien : Plongeon, Mains, Dégagement, Réflexes, Vitesse, Placement)
  return shortPosition(position) === 'GB' ? ['PLO', 'MAI', 'DÉG', 'RÉF', 'VIT', 'PLA'] : ['VIT', 'TIR', 'PAS', 'DRI', 'DÉF', 'PHY'];
}

/** Intitulés en toutes lettres (écran du Président). */
export function statNames(position: string | null | undefined, kind?: CardKind) {
  if (kind === 'arbitre') return ['Décisions', 'Autorité', 'Cartons jaunes', 'Cartons rouges', 'Physique', 'Achetable'];
  return shortPosition(position) === 'GB'
    ? ['Plongeon', 'Mains', 'Dégagement', 'Réflexes', 'Vitesse', 'Placement']
    : ['Vitesse', 'Tir', 'Passe', 'Dribble', 'Défense', 'Physique'];
}

/** Stats d'une version spéciale proposées au Président : celles de la carte or, montées de l'écart de note. */
export function boostStats(stats: number[] | null, base: number, rating: number): number[] | null {
  if (!stats) return null;
  const d = rating - base;
  return stats.map((s) => Math.max(1, Math.min(99, s + d)));
}

/** Stats proposées tant que le Président ne les a pas réglées : autour de la note, selon le poste. */
export function defaultStats(rating: number, position: string | null | undefined, kind?: CardKind): number[] {
  const off: Record<string, number[]> = {
    Attaquant: [2, 3, -4, 1, -38, -3],
    Milieu: [-3, -4, 3, 2, -14, -4],
    Défenseur: [-8, -30, -10, -12, 3, 2],
    Gardien: [2, -1, -9, 3, -30, -2],
    arbitre: [0, 1, -8, -15, -4, -25],
    x: [0, -2, -2, 0, -12, -2],
  };
  const o = kind === 'arbitre' ? off.arbitre : (off[position ?? 'x'] ?? off.x);
  return o.map((d) => Math.max(25, Math.min(99, rating + d)));
}

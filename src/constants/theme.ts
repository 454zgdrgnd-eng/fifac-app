import { Platform } from 'react-native';

/** Les fonds possibles (fond, cartes, bordures, textes). */
const FONDS = {
  noir: {
    bg: '#0E0D0C',
    card: '#181614',
    cardAlt: '#211E1A',
    border: '#2F2A23',
    wine: '#1F1B15',
    text: '#EEE5CC',
    muted: '#A79F92',
    faint: '#6B645A',
    pitchA: '#171511',
    pitchB: '#1C1A15',
  },
  bordeaux: {
    bg: '#17070C',
    card: '#251017',
    cardAlt: '#30141D',
    border: '#46202A',
    wine: '#3A1421',
    text: '#F3E7D4',
    muted: '#BFA3A3',
    faint: '#7E5C63',
    pitchA: '#21101A',
    pitchB: '#2A141E',
  },
  nuit: {
    bg: '#0A0F1A',
    card: '#121A2A',
    cardAlt: '#182236',
    border: '#24314A',
    wine: '#16203A',
    text: '#E9EEF7',
    muted: '#9AA7BD',
    faint: '#5D6B84',
    pitchA: '#0F1828',
    pitchB: '#131E31',
  },
  violet: {
    bg: '#100A1A',
    card: '#1A1228',
    cardAlt: '#221734',
    border: '#33244A',
    wine: '#2A1C40',
    text: '#EFE9F7',
    muted: '#A99CBE',
    faint: '#6A5C80',
    pitchA: '#160F24',
    pitchB: '#1B132C',
  },
} as const;

/** Les couleurs d'accent possibles (boutons, titres en couleur, onglet actif…). */
const ACCENTS = {
  or: { gold: '#D6A65E', goldLight: '#EBC98C', goldSoft: 'rgba(214,166,94,0.14)' },
  rouge: { gold: '#E35468', goldLight: '#F08A98', goldSoft: 'rgba(227,84,104,0.15)' },
  ciel: { gold: '#6CB6FF', goldLight: '#A5D2FF', goldSoft: 'rgba(108,182,255,0.15)' },
  argent: { gold: '#C9D2DC', goldLight: '#E7ECF1', goldSoft: 'rgba(201,210,220,0.14)' },
  corail: { gold: '#FF7A66', goldLight: '#FFA799', goldSoft: 'rgba(255,122,102,0.15)' },
} as const;

/** Deuxième couleur (le five, l'équipe de la semaine, les « places libres »…). */
const SECONDES = { vert: '#5FD49A', ciel: '#6CB6FF', turquoise: '#3DD6C6', argent: '#C9D2DC' } as const;

/** Les ambiances complètes : un fond + un accent. */
export const THEMES = {
  or: { fond: 'noir', accent: 'or', seconde: 'vert', label: 'Classique : noir, or et vert' },
  bordeaux: { fond: 'bordeaux', accent: 'or', seconde: 'vert', label: 'Bordeaux, or et vert' },
  nuit: { fond: 'nuit', accent: 'or', seconde: 'ciel', label: 'Bleu nuit, or et bleu ciel' },
  corail: { fond: 'nuit', accent: 'corail', seconde: 'turquoise', label: 'Bleu nuit, corail et turquoise' },
  royal: { fond: 'violet', accent: 'or', seconde: 'turquoise', label: 'Violet royal, or et turquoise' },
  rouge: { fond: 'noir', accent: 'rouge', seconde: 'argent', label: 'Noir, rouge et argent' },
} as const;
export type ThemeName = keyof typeof THEMES;

/** L'ambiance de l'app. (Sur le web, « ?theme=nuit » dans l'adresse permet d'essayer les autres.) */
const fromUrl =
  Platform.OS === 'web' && typeof location !== 'undefined' ? (new URLSearchParams(location.search).get('theme') as ThemeName | null) : null;
export const THEME: ThemeName = fromUrl && fromUrl in THEMES ? fromUrl : 'nuit';

const T = THEMES[THEME];
const fond = FONDS[T.fond];
const seconde = SECONDES[T.seconde];

/** Mélange deux couleurs #RRGGBB (a = part de la première). */
function mix(c1: string, c2: string, a: number) {
  const p = (c: string, i: number) => parseInt(c.slice(1 + i * 2, 3 + i * 2), 16);
  const v = [0, 1, 2].map((i) => Math.round(p(c1, i) * a + p(c2, i) * (1 - a)));
  return `#${v.map((x) => x.toString(16).padStart(2, '0')).join('')}`;
}

export const C = {
  ...fond,
  ...ACCENTS[T.accent],
  live: '#FF5A52',
  silver: '#A9BCD4', // les admins, argent acier (le président est en or)
  green: seconde,
  // Le five (course au Ballon d'Or, équipe de la semaine) a sa propre couleur, pour ne pas le confondre avec les compétitions.
  five: seconde,
  // Cartes légèrement transparentes : on devine le fond animé derrière
  glass: `${fond.card}E0`,
  goldCard: `${mix(ACCENTS[T.accent].gold, fond.card, 0.08)}E0`, // fond des cartes mises en avant
  fiveBg: `${mix(seconde, fond.card, 0.08)}E0`,
  fiveBorder: mix(seconde, fond.card, 0.4),
} as const;

export const S = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const R = { sm: 8, md: 14, lg: 20, pill: 999 } as const;

export const Fonts = {
  serif: Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia, serif' }),
} as const;

/** Couleur très atténuée pour le fond des étiquettes d'information : « #D6A65E » → « #D6A65E26 ». */
export const tint = (color: string) => (/^#[0-9a-f]{6}$/i.test(color) ? `${color}26` : C.border);

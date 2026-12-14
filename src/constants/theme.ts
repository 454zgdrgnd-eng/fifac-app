import { Platform } from 'react-native';

/**
 * Deux ambiances : « or » (fond noir) et « bordeaux » (fond bordeaux profond, toujours avec l'or).
 * Pour revenir en arrière, il suffit de changer THEME.
 */
export const THEME: 'or' | 'bordeaux' = 'bordeaux';

const FONDS = {
  or: {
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
} as const;

export const C = {
  ...FONDS[THEME],
  gold: '#D6A65E',
  goldLight: '#EBC98C',
  goldSoft: 'rgba(214,166,94,0.14)',
  live: '#FF5A52',
  green: '#5FD49A',
  // Le five (course au Ballon d'Or, équipe de la semaine) a sa propre couleur, pour ne pas le confondre avec les compétitions (or).
  five: '#5FD49A',
  fiveBg: THEME === 'bordeaux' ? '#14170F' : '#111A14',
  fiveBorder: '#2B5A40',
} as const;

export const S = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const R = { sm: 8, md: 14, lg: 20, pill: 999 } as const;

export const Fonts = {
  serif: Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia, serif' }),
} as const;

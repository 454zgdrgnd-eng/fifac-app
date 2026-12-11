import { Platform } from 'react-native';

export const C = {
  bg: '#1A0509',
  card: '#2A0A12',
  cardAlt: '#35101A',
  border: '#4D1A27',
  wine: '#601124',
  gold: '#D6A65E',
  goldLight: '#EBC98C',
  goldSoft: 'rgba(214,166,94,0.15)',
  text: '#F1EBD0',
  muted: '#BBA3A0',
  faint: '#7E5D63',
  live: '#FF6B6B',
  green: '#6BD69C',
} as const;

export const S = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const R = { sm: 8, md: 14, lg: 20, pill: 999 } as const;

export const Fonts = {
  serif: Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia, serif' }),
} as const;

import { Platform } from 'react-native';

export const C = {
  bg: '#0B0B0C',
  card: '#161618',
  cardAlt: '#1F1F23',
  border: '#2A2A30',
  gold: '#D4AF37',
  goldLight: '#F0D27A',
  goldSoft: 'rgba(212,175,55,0.14)',
  text: '#F5F5F5',
  muted: '#9A9AA3',
  faint: '#5E5E66',
  live: '#E5484D',
  green: '#3DD68C',
} as const;

export const S = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const R = { sm: 8, md: 14, lg: 20, pill: 999 } as const;

export const Fonts = {
  serif: Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia, serif' }),
} as const;

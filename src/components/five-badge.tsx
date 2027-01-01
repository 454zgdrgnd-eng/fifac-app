import { StyleSheet, Text } from 'react-native';

import { C, tint } from '@/constants/theme';

/** Badge d'un five : OFFICIEL (doré, compte pour la saison) ou ENTRAÎNEMENT (gris). */
export function FiveKindBadge({ kind, long }: { kind?: string | null; long?: boolean }) {
  const official = kind !== 'entrainement';
  return (
    <Text style={[styles.badge, official ? styles.gold : styles.grey]} allowFontScaling={false}>
      {official ? (long ? 'OFFICIEL · COMPTE POUR LA SAISON' : 'OFFICIEL') : 'ENTRAÎNEMENT'}
    </Text>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    overflow: 'hidden',
  },
  gold: { color: C.gold, backgroundColor: tint(C.gold) },
  grey: { color: C.muted, backgroundColor: C.border },
});

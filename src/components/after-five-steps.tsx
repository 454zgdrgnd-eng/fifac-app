import { StyleSheet, Text, View } from 'react-native';

import { C, S } from '@/constants/theme';

const STEPS = ['Notes', 'TOTW', 'Cartes'];

/** Parcours « Après le five » : ① les notes, ② l'équipe de la semaine, ③ les cartes à révéler. */
export function AfterFiveSteps({ step }: { step: 1 | 2 | 3 }) {
  return (
    <View style={styles.row}>
      {STEPS.map((label, i) => {
        const n = i + 1;
        const done = n < step;
        const on = n === step;
        return (
          <View key={label} style={styles.item}>
            <View style={[styles.dot, (done || on) && { backgroundColor: C.gold, borderColor: C.gold }]}>
              <Text style={[styles.n, (done || on) && { color: C.bg }]}>{done ? '✓' : n}</Text>
            </View>
            <Text style={[styles.label, on && { color: C.gold }]}>{label}</Text>
            {n < STEPS.length && <View style={[styles.bar, done && { backgroundColor: C.gold }]} />}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: S.xs, paddingVertical: S.sm },
  item: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: C.muted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  n: { color: C.muted, fontWeight: '900', fontSize: 12 },
  label: { color: C.muted, fontWeight: '800', fontSize: 13 },
  bar: { width: 18, height: 2, backgroundColor: C.border, marginHorizontal: 4 },
});

import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text, View } from 'react-native';

import { C, R, S } from '@/constants/theme';
import { monthLabel } from '@/lib/player-photo';
import type { MonthlyAward } from '@/lib/types';
import { Avatar } from './avatar';

const LABEL = { joueur: 'Joueur du mois', gardien: 'Gardien du mois' } as const;
const ICON = { joueur: 'star', gardien: 'hand-left' } as const;

/** Joueur et gardien du mois, côte à côte, avec leur photo. */
export function MonthlyCard({ awards, compact }: { awards: MonthlyAward[]; compact?: boolean }) {
  if (!awards.length) return null;
  const order = ['joueur', 'gardien'] as const;
  const list = order.map((c) => awards.find((a) => a.category === c)).filter(Boolean) as MonthlyAward[];
  return (
    <View style={[styles.wrap, compact && { flex: 1, padding: S.md }]}>
      <Text style={styles.month}>{monthLabel(awards[0].month).toUpperCase()}</Text>
      <View style={styles.row}>
        {list.map((a) => (
          <View key={a.id} style={styles.tile}>
            <Avatar name={a.name} url={a.photo_url} size={compact ? 72 : 84} gold />
            <View style={styles.badge}>
              <Ionicons name={ICON[a.category]} size={12} color={C.bg} />
              <Text style={styles.badgeText}>{LABEL[a.category]}</Text>
            </View>
            <Text style={styles.name} numberOfLines={1}>
              {a.name}
            </Text>
            {!!a.note && !compact && (
              <Text style={styles.note} numberOfLines={2}>
                {a.note}
              </Text>
            )}
          </View>
        ))}
      </View>
    </View>
  );
}

/** En attendant le premier vote : les deux places du mois, avec un point d'interrogation. */
export function MonthlyPlaceholder() {
  const now = new Date();
  const month = now.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  const next = new Date(now.getFullYear(), now.getMonth() + 1, 1).toLocaleDateString('fr-FR', { month: 'long' });
  return (
    <View style={[styles.wrap, { borderColor: C.border }]}>
      <Text style={styles.month}>{month.toUpperCase()}</Text>
      <View style={styles.row}>
        {(['joueur', 'gardien'] as const).map((c) => (
          <View key={c} style={styles.tile}>
            <View style={styles.mystery}>
              <Text style={styles.q}>?</Text>
            </View>
            <View style={styles.badge}>
              <Ionicons name={ICON[c]} size={12} color={C.bg} />
              <Text style={styles.badgeText}>{LABEL[c]}</Text>
            </View>
            <Text style={[styles.name, { color: C.muted }]}>À venir</Text>
          </View>
        ))}
      </View>
      <Text style={styles.note}>Dévoilés début {next}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  mystery: {
    width: 84,
    height: 84,
    borderRadius: 42,
    borderWidth: 2,
    borderColor: C.gold,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.bg,
  },
  q: { color: C.gold, fontSize: 34, fontWeight: '900' },
  wrap: { backgroundColor: C.card, borderRadius: R.md, borderWidth: 1, borderColor: C.gold, padding: S.lg, gap: S.md },
  month: { color: C.gold, fontSize: 12, fontWeight: '800', letterSpacing: 2, textAlign: 'center' },
  row: { flexDirection: 'row', gap: S.md },
  tile: { flex: 1, alignItems: 'center', gap: 6 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: C.gold,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginTop: -14,
  },
  badgeText: { color: C.bg, fontSize: 10, fontWeight: '900' },
  name: { color: C.text, fontSize: 16, fontWeight: '900' },
  note: { color: C.muted, fontSize: 12, textAlign: 'center' },
});

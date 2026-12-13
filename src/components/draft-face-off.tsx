import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { C, R, S } from '@/constants/theme';
import type { Player, Team } from '@/lib/types';
import { Card } from './ui';

const ORDER = { Gardien: 0, Défenseur: 1, Milieu: 2, Attaquant: 3 } as const;
const SHORT = { Gardien: 'GB', Défenseur: 'DÉF', Milieu: 'MIL', Attaquant: 'ATT' } as const;

const coachOf = (t: Team) => t.name.replace(/^Équipe\s+/i, '');

/** Les deux équipes d'un draft face à face : coach, titulaires par ligne, et le banc. */
export function DraftFaceOff({
  teams,
  players,
  tournamentId,
  compact,
}: {
  teams: Team[];
  players: Player[];
  tournamentId?: string;
  compact?: boolean;
}) {
  if (teams.length !== 2) return null;
  const side = (t: Team) => {
    const ps = players.filter((p) => p.team_id === t.id);
    const starters = ps.filter((p) => p.position).sort((a, b) => ORDER[a.position!] - ORDER[b.position!]);
    const bench = ps.filter((p) => !p.position);
    return (
      <View style={styles.col}>
        <View style={[styles.coach, { borderColor: t.color ?? C.gold }]}>
          <Text style={styles.coachLabel}>COACH</Text>
          <Text style={styles.coachName} numberOfLines={1} adjustsFontSizeToFit>
            {coachOf(t).replace(/^Coach\s+/i, '')}
          </Text>
        </View>
        {starters.map((p) => (
          <View key={p.id} style={styles.line}>
            <Text style={styles.pos}>{SHORT[p.position!]}</Text>
            <Text style={styles.name} numberOfLines={1}>
              {p.name}
            </Text>
          </View>
        ))}
        {!compact && bench.length > 0 && (
          <>
            <Text style={styles.bench}>BANC</Text>
            {bench.map((p) => (
              <Text key={p.id} style={[styles.name, { color: C.muted }]} numberOfLines={1}>
                {p.name}
              </Text>
            ))}
          </>
        )}
      </View>
    );
  };
  return (
    <Card gold onPress={tournamentId ? () => router.push(`/tournoi/${tournamentId}`) : undefined} style={{ gap: S.md }}>
      <Text style={styles.title}>LES ÉQUIPES DU DRAFT</Text>
      <View style={styles.row}>
        {side(teams[0])}
        <View style={styles.vs}>
          <Text style={styles.vsText}>VS</Text>
        </View>
        {side(teams[1])}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { color: C.gold, fontSize: 12, fontWeight: '800', letterSpacing: 1.6, textAlign: 'center' },
  row: { flexDirection: 'row', gap: S.sm },
  col: { flex: 1, gap: 6, minWidth: 0 },
  coach: { borderLeftWidth: 3, paddingLeft: S.sm, marginBottom: 4 },
  coachLabel: { color: C.muted, fontSize: 10, fontWeight: '800', letterSpacing: 1.4 },
  coachName: { color: C.text, fontSize: 22, fontWeight: '900' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  pos: { color: C.gold, fontSize: 10, fontWeight: '900', width: 26 },
  name: { color: C.text, fontSize: 13, fontWeight: '700', flexShrink: 1 },
  bench: { color: C.faint, fontSize: 10, fontWeight: '800', letterSpacing: 1.4, marginTop: 6 },
  vs: { width: 30, alignItems: 'center', paddingTop: 10 },
  vsText: {
    color: C.bg,
    backgroundColor: C.gold,
    fontWeight: '900',
    fontSize: 11,
    paddingHorizontal: 5,
    paddingVertical: 3,
    borderRadius: R.sm,
    overflow: 'hidden',
  },
});

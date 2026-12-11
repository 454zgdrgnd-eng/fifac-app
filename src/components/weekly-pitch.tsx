import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text, View } from 'react-native';

import { C, R, S } from '@/constants/theme';
import { FIVE_SLOTS, type WeeklyTeam } from '@/lib/types';

/** Terrain de five avec les 5 joueurs de l'équipe de la semaine (1-2-2). */
export function WeeklyPitch({ team }: { team: WeeklyTeam }) {
  const p = (i: number) => (
    <PlayerCard
      key={i}
      name={team.players[i]?.name ?? '—'}
      note={team.players[i]?.note ?? null}
      pos={FIVE_SLOTS[i].short}
      star={team.star_index === i}
    />
  );
  return (
    <View style={styles.pitch}>
      {/* bandes de pelouse */}
      {Array.from({ length: 7 }).map((_, i) => (
        <View key={i} style={[styles.stripe, { top: `${(i * 100) / 7}%`, backgroundColor: i % 2 ? '#171511' : '#1C1A15' }]} />
      ))}
      {/* lignes */}
      <View style={styles.border} />
      <View style={styles.centerCircle} />
      <View style={styles.box} />
      <View style={styles.goal} />

      <View style={styles.rows}>
        <View style={styles.row}>{[3, 4].map(p)}</View>
        <View style={styles.row}>{[1, 2].map(p)}</View>
        <View style={styles.row}>{[0].map(p)}</View>
      </View>
    </View>
  );
}

function initials(name: string) {
  return name
    .replace(/\./g, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');
}

function PlayerCard({ name, note, pos, star }: { name: string; note: string | null; pos: string; star: boolean }) {
  return (
    <View style={styles.slot}>
      <View style={[styles.card, star && styles.cardStar]}>
        {star && (
          <View style={styles.starBadge}>
            <Ionicons name="star" size={12} color={C.bg} />
          </View>
        )}
        <Text style={[styles.pos, star && { color: C.bg }]}>{pos}</Text>
        <Text style={[styles.init, star && { color: C.bg }]}>{initials(name)}</Text>
        <View style={[styles.nameBar, star && { backgroundColor: C.bg }]}>
          <Text numberOfLines={1} style={[styles.name, star && { color: C.gold }]}>
            {name}
          </Text>
        </View>
      </View>
      {!!note && (
        <Text numberOfLines={2} style={styles.note}>
          {note}
        </Text>
      )}
    </View>
  );
}

const LINE = 'rgba(238,229,204,0.22)';

const styles = StyleSheet.create({
  pitch: {
    aspectRatio: 0.78,
    borderRadius: R.md,
    overflow: 'hidden',
    backgroundColor: '#171511',
    borderWidth: 1,
    borderColor: C.border,
  },
  stripe: { position: 'absolute', left: 0, right: 0, height: `${100 / 7}%` },
  border: { position: 'absolute', top: 10, left: 10, right: 10, bottom: 10, borderWidth: 2, borderColor: LINE, borderRadius: 4 },
  centerCircle: {
    position: 'absolute',
    top: -60,
    alignSelf: 'center',
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 2,
    borderColor: LINE,
  },
  box: {
    position: 'absolute',
    bottom: 10,
    alignSelf: 'center',
    width: '46%',
    height: '20%',
    borderWidth: 2,
    borderBottomWidth: 0,
    borderColor: LINE,
    borderTopLeftRadius: 60,
    borderTopRightRadius: 60,
  },
  goal: { position: 'absolute', bottom: 4, alignSelf: 'center', width: '20%', height: 6, backgroundColor: LINE, borderRadius: 3 },
  rows: { flex: 1, justifyContent: 'space-around', paddingTop: S.lg, paddingBottom: S.xl },
  row: { flexDirection: 'row', justifyContent: 'space-evenly' },
  slot: { alignItems: 'center', width: 104, gap: 4 },
  card: {
    width: 80,
    height: 98,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: C.gold,
    backgroundColor: C.card,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 6,
    overflow: 'visible',
  },
  cardStar: { backgroundColor: C.gold, borderColor: C.goldLight, transform: [{ scale: 1.08 }] },
  starBadge: {
    position: 'absolute',
    top: -9,
    right: -9,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: C.goldLight,
    borderWidth: 2,
    borderColor: C.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pos: { color: C.gold, fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  init: { color: C.text, fontSize: 26, fontWeight: '900', letterSpacing: -0.5 },
  nameBar: {
    alignSelf: 'stretch',
    backgroundColor: C.gold,
    borderBottomLeftRadius: 9,
    borderBottomRightRadius: 9,
    paddingVertical: 4,
    paddingHorizontal: 4,
  },
  name: { color: C.bg, fontSize: 11, fontWeight: '800', textAlign: 'center' },
  note: { color: C.text, fontSize: 11, textAlign: 'center', opacity: 0.85 },
});

import { useNames } from '@/hooks/use-names';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Image, StyleSheet, Text, View } from 'react-native';

import { initialsOf } from './avatar';

import { C, R, S } from '@/constants/theme';
import { FIVE_SLOTS, SUB_INDEX, type WeeklyTeam } from '@/lib/types';

/** Terrain de five avec les 5 joueurs de l'équipe de la semaine (1-2-2), et le remplaçant sur le banc. */
export function WeeklyPitch({ team }: { team: WeeklyTeam }) {
  const nameOf = useNames();
  const p = (i: number) => (
    <PlayerCard
      key={i}
      name={team.players[i]?.name ? nameOf(team.players[i].name, team.players[i].profile_id) : '—'}
      note={team.players[i]?.note ?? null}
      photo={team.players[i]?.photo_url ?? null}
      pos={FIVE_SLOTS[i].short}
      star={false}
      totw={team.players[i]?.totw ?? null}
    />
  );
  const sub = team.players[SUB_INDEX];
  return (
    <View style={{ gap: S.sm }}>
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
      {!!sub?.name && sub.name !== '—' && (
        <View style={styles.bench}>
          <Text style={styles.benchLabel}>BANC</Text>
          {p(SUB_INDEX)}
        </View>
      )}
    </View>
  );
}

function PlayerCard({
  name,
  note,
  pos,
  star,
  photo,
  totw,
}: {
  name: string;
  note: string | null;
  pos: string;
  star: boolean;
  photo: string | null;
  totw: { rating: number; color: string } | null;
}) {
  return (
    <View style={styles.slot}>
      <View style={[styles.card, star && styles.cardStar, !!totw && !star && { backgroundColor: totw.color, borderColor: '#E5C66B' }]}>
        {!!totw && (
          <View style={styles.totw}>
            <Text style={styles.totwText}>{totw.rating}</Text>
          </View>
        )}
        {star && (
          <View style={styles.starBadge}>
            <Ionicons name="star" size={12} color={C.bg} />
          </View>
        )}
        <Text style={[styles.pos, star && { color: C.bg }]}>{pos}</Text>
        {photo ? (
          <Image source={{ uri: photo }} style={styles.photo} />
        ) : (
          <Text style={[styles.init, star && { color: C.bg }]}>{initialsOf(name)}</Text>
        )}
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
  totw: {
    position: 'absolute',
    top: -8,
    left: -8,
    zIndex: 2,
    backgroundColor: '#E5C66B',
    borderRadius: 9,
    paddingHorizontal: 5,
    borderWidth: 2,
    borderColor: '#0E0D0C',
  },
  totwText: { color: '#0E0D0C', fontSize: 11, fontWeight: '900' },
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
  photo: { width: 46, height: 46, borderRadius: 23, borderWidth: 1, borderColor: C.goldLight },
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
  bench: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: S.lg,
    paddingVertical: S.md,
    paddingHorizontal: S.lg,
    borderRadius: R.md,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.card,
  },
  benchLabel: { color: C.muted, fontSize: 11, fontWeight: '800', letterSpacing: 2 },
});

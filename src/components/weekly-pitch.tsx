import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { useLoad } from '@/hooks/use-load';
import { getCareersCached } from '@/lib/career';
import { cardHeight } from './fut-card';
import { PersonCard } from './person-card';
import type { CardKind } from '@/lib/cards';

import { C, R, S } from '@/constants/theme';
import { SUB_INDEX, type WeeklyTeam } from '@/lib/types';

/** Terrain de five : les cartes TOTW des 5 joueurs de l'équipe de la semaine (1-2-2), et le remplaçant sur le banc. */
export function WeeklyPitch({ team, kind = 'totw', period: periodLabel }: { team: WeeklyTeam; kind?: CardKind; period?: string }) {
  const careers = useLoad(getCareersCached);
  const { width } = useWindowDimensions();
  const cardW = Math.min(140, Math.floor((Math.min(width, 520) - 2 * S.lg - 3 * S.md) / 2));
  const period =
    periodLabel ?? `Semaine du ${new Date(team.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }).replace('.', '')}`;
  const p = (i: number) => {
    const pl = team.players[i];
    if (!pl?.name || pl.name === '—') return <View key={i} style={{ width: cardW, height: cardHeight(cardW) }} />;
    return careers.data ? (
      <PersonCard
        key={i}
        careers={careers.data}
        name={pl.name}
        profileId={pl.profile_id}
        photo={pl.photo_url}
        kind={kind}
        period={period}
        width={cardW}
      />
    ) : (
      <View key={i} style={{ width: cardW, height: cardHeight(cardW) }} />
    );
  };
  const sub = team.players[SUB_INDEX];
  return (
    <View style={{ gap: S.sm }}>
      <View style={styles.pitch}>
        {/* bandes de pelouse */}
        {Array.from({ length: 7 }).map((_, i) => (
          <View key={i} style={[styles.stripe, { top: `${(i * 100) / 7}%`, backgroundColor: i % 2 ? C.pitchA : C.pitchB }]} />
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
    borderColor: C.bg,
  },
  totwText: { color: C.bg, fontSize: 11, fontWeight: '900' },
  pitch: {
    borderRadius: R.md,
    overflow: 'hidden',
    backgroundColor: C.pitchA,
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
  rows: { gap: S.md, paddingTop: S.lg, paddingBottom: S.xl },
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
    alignItems: 'center',
    gap: S.sm,
    paddingVertical: S.md,
    paddingHorizontal: S.lg,
    borderRadius: R.md,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.card,
  },
  benchLabel: { color: C.muted, fontSize: 11, fontWeight: '800', letterSpacing: 2, textAlign: 'center' },
});

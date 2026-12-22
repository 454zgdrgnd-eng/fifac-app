import { StyleSheet, Text, View } from 'react-native';

import { SEASON } from '@/config';
import { C, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { backend } from '@/lib/backend';
import type { Career } from '@/lib/career';
import { getSeason } from '@/lib/season';
import type { Five, FiveRating } from '@/lib/types';

import { Card, T } from './ui';

/**
 * « Ma saison » (ou « Sa saison » vue par le Président et les admins) : fives officiels, moyenne, TOTW, matchs en compétition,
 * buts (gardien : clean sheets et buts encaissés par match), cartes, et son rang chez les meilleurs joueurs ou gardiens.
 */
export function MySeason({ c, userId, own = true }: { c: Career; userId: string; own?: boolean }) {
  const { data } = useLoad(async () => {
    const [season, ratings, fives] = await Promise.all([
      getSeason().catch(() => null),
      backend.list<FiveRating>('five_ratings', { eq: { user_id: userId } }).catch(() => [] as FiveRating[]),
      backend.list<Five>('fives').catch(() => [] as Five[]),
    ]);
    // Seuls les fives officiels comptent
    const inSeason = new Set(
      fives.filter((f) => f.kind !== 'entrainement' && f.date >= SEASON.start && f.date <= `${SEASON.end}T23:59`).map((f) => f.id),
    );
    const mine = ratings.filter((r) => inSeason.has(r.five_id));
    const me = season?.players.find((p) => p.profileId === userId) ?? null;
    const keeper = c.position === 'Gardien' || !!me?.isKeeper;
    const list = keeper ? season?.mainDor : season?.ballonDor;
    const bo = list?.findIndex((p) => p.profileId === userId) ?? -1;
    return {
      fives: mine.length,
      avg: mine.length ? mine.reduce((a, r) => a + r.rating, 0) / mine.length : null,
      best: mine.length ? Math.max(...mine.map((r) => r.rating)) : null,
      me,
      bo: bo >= 0 ? bo + 1 : null,
      keeper,
    };
  }, [userId]);
  if (!data) return null;
  const cards = c.cards.filter((x) => x.at.slice(0, 10) >= SEASON.start).length;
  const stats: [string, string][] = [
    ['Fives officiels', String(data.fives)],
    ['Moyenne', data.avg !== null ? `${data.avg.toFixed(1).replace('.', ',')}/10` : '–'],
    ['Meilleure note', data.best !== null ? `${data.best}/10` : '–'],
    ['TOTW', String(data.me?.weekly ?? 0)],
    ['Matchs en compét', String(data.me?.matches ?? 0)],
    ...((data.keeper
      ? [
          ['Clean sheets', String(data.me?.cleanSheets ?? 0)],
          ['Encaissés / match', data.me?.matches ? (data.me.conceded / data.me.matches).toFixed(1).replace('.', ',') : '–'],
        ]
      : [['Buts', String(data.me?.goals ?? 0)]]) as [string, string][]),
    ['Titres', String(data.me?.titles ?? 0)],
    ['Cartes débloquées', String(cards)],
  ];
  return (
    <Card style={{ gap: S.md }}>
      <View style={styles.head}>
        <T variant="label" style={{ color: C.gold }}>
          {own ? 'Ma' : 'Sa'} saison {SEASON.label}
        </T>
        {!!data.bo && (
          <Text style={styles.rank}>
            {data.keeper ? 'Meilleurs gardiens' : 'Meilleurs joueurs'} : {data.bo === 1 ? '1er' : `${data.bo}e`}
          </Text>
        )}
      </View>
      <View style={styles.grid}>
        {stats.map(([label, value]) => (
          <View key={label} style={styles.cell}>
            <Text style={styles.value}>{value}</Text>
            <Text style={styles.label}>{label}</Text>
          </View>
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rank: { color: C.gold, fontWeight: '800', fontSize: 13 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: S.md },
  cell: { width: '25%', alignItems: 'center', gap: 2 },
  value: { color: C.text, fontWeight: '900', fontSize: 18 },
  label: { color: C.muted, fontSize: 11, textAlign: 'center' },
});

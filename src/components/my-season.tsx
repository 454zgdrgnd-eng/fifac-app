import { StyleSheet, Text, View } from 'react-native';

import { SEASON } from '@/config';
import { C, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { backend } from '@/lib/backend';
import type { Career } from '@/lib/career';
import { getLigueSeason } from '@/lib/ligue';
import { getSeason } from '@/lib/season';
import type { Five, FiveRating } from '@/lib/types';

import { Card, T } from './ui';

/**
 * « Ma saison » (ou « Sa saison » vue par le Président et les admins) : fives officiels, moyenne, TOTW, matchs en compétition,
 * buts (gardien : clean sheets et buts encaissés par match), cartes, et son rang aux stats de la saison.
 */
export function MySeason({ c, userId, own = true }: { c: Career; userId: string; own?: boolean }) {
  const { data } = useLoad(async () => {
    const [season, ratings, fives, ligue] = await Promise.all([
      getSeason().catch(() => null),
      backend.list<FiveRating>('five_ratings', { eq: { user_id: userId } }).catch(() => [] as FiveRating[]),
      backend.list<Five>('fives').catch(() => [] as Five[]),
      getLigueSeason().catch(() => null),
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
      ligue: ligue?.bilan.find((r) => r.key === userId) ?? null,
      pichichi: (ligue?.pichichi.findIndex((r) => r.key === userId) ?? -1) + 1,
      mur: ligue?.mur.find((r) => r.key === userId) ?? null,
      murRank: (ligue?.mur.findIndex((r) => r.key === userId) ?? -1) + 1,
    };
  }, [userId]);
  if (!data) return null;
  // Compétitions (comme l'onglet Stats › Saison) : pas de « matchs joués », pas de rang général
  const compet: [string, string][] = [
    ['Titres', String(data.me?.titles ?? 0)],
    ...((data.keeper
      ? [
          ['Clean sheets', String(data.me?.cleanSheets ?? 0)],
          ['Buts pris/match', data.me?.matches ? (data.me.conceded / data.me.matches).toFixed(1).replace('.', ',') : '0'],
        ]
      : [['Buts', String(data.me?.goals ?? 0)]]) as [string, string][]),
    ['Hommes du match', String(data.me?.motm ?? 0)],
  ];
  // Fives (comme l'onglet Stats › FIFAC League)
  const lg = data.ligue;
  const fives: [string, string][] = [
    ['Moyenne', data.avg !== null ? `${data.avg.toFixed(1).replace('.', ',')}/10` : '–'],
    ['Meilleure note', data.best !== null ? `${data.best}/10` : '–'],
    ['Éq. semaine', String(data.me?.weekly ?? 0)],
    ['Joueur du mois', String(data.me?.monthly ?? 0)],
    ...((lg
      ? [
          ...(data.keeper && data.mur
            ? [
                ['Clean sheets', String(data.mur.cleanSheets)],
                ['Rang gardiens', data.murRank === 1 ? '1er' : `${data.murRank}e`],
              ]
            : [
                ['Buts', String(lg.goals)],
                ['Rang buteurs', data.pichichi ? (data.pichichi === 1 ? '1er' : `${data.pichichi}e`) : '–'],
              ]),
          ['Bilan G-N-P', `${lg.won}-${lg.drawn}-${lg.lost}`],
          ['Fives gagnés', `${lg.fivesWon} 🏆`],
        ]
      : []) as [string, string][]),
  ];
  // On ne montre que ce qui existe : pas de « Titres : 0 » ni de « Moyenne : – »
  const shown = (items: [string, string][]) => items.filter(([, v]) => !/^(0|–|0-0-0|0 🏆)$/.test(v));
  const grid = (items: [string, string][]) => (
    <View style={styles.grid}>
      {shown(items).map(([label, value]) => (
        <View key={label} style={styles.cell}>
          <Text style={styles.value}>{value}</Text>
          <Text style={styles.label}>{label}</Text>
        </View>
      ))}
    </View>
  );
  return (
    <Card style={{ gap: S.md }}>
      <T variant="label" style={{ color: C.gold }}>
        {own ? 'Ma' : 'Sa'} saison {SEASON.label}
      </T>
      {!!shown(compet).length && (
        <>
          <T variant="small" style={{ color: C.muted, fontWeight: '800' }}>
            🏆 Compétitions
          </T>
          {grid(compet)}
        </>
      )}
      {!!shown(compet).length && !!shown(fives).length && <View style={styles.sep} />}
      {!!shown(fives).length && (
        <>
          <T variant="small" style={{ color: C.muted, fontWeight: '800' }}>
            ⚽ FIFAC League{data.fives ? ` · ${data.fives} five${data.fives > 1 ? 's' : ''}` : ''}
          </T>
          {grid(fives)}
        </>
      )}
      {!shown(compet).length && !shown(fives).length && (
        <T variant="small" style={{ color: C.muted }}>
          Pas encore de stats cette saison. Ça arrive au premier match !
        </T>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: C.border },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rank: { color: C.gold, fontWeight: '800', fontSize: 13 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: S.md },
  cell: { width: '33.33%', alignItems: 'center', gap: 2 },
  value: { color: C.text, fontWeight: '900', fontSize: 18 },
  label: { color: C.muted, fontSize: 11, textAlign: 'center' },
});

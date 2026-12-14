import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { C, R, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { getCareersCached } from '@/lib/career';
import { monthLabel } from '@/lib/player-photo';
import type { MonthlyAward } from '@/lib/types';
import { LockedCard } from './fut-card';
import { PersonCard } from './person-card';

const TYPE = { joueur: 'joueur_mois', gardien: 'gardien_mois' } as const;
const LABEL = { joueur: 'Joueur du mois', gardien: 'Gardien du mois' } as const;
const ICON = { joueur: 'star', gardien: 'hand-left' } as const;

/** Largeur d'une des deux cartes côte à côte dans le cadre (écran − marges − cadre − espace). */
function useHalf() {
  const { width } = useWindowDimensions();
  return Math.floor((Math.min(width, 520) - 2 * S.lg - 2 * S.md - S.sm) / 2);
}

/** Joueur et gardien du mois, en cartes FUT côte à côte (POTM, GOTM). */
export function MonthlyCard({ awards }: { awards: MonthlyAward[]; compact?: boolean }) {
  const careers = useLoad(getCareersCached);
  const w = useHalf();
  if (!awards.length) return null;
  const list = (['joueur', 'gardien'] as const).map((c) => awards.find((a) => a.category === c)).filter(Boolean) as MonthlyAward[];
  const period = monthLabel(awards[0].month);
  return (
    <View style={styles.wrap}>
      <Text style={styles.month}>{period.toUpperCase()}</Text>
      <View style={styles.row}>
        {list.map((a) => (
          <View key={a.id} style={{ width: w, gap: 6 }}>
            {careers.data ? (
              <PersonCard
                careers={careers.data}
                name={a.name}
                profileId={a.profile_id}
                photo={a.photo_url}
                typeId={TYPE[a.category]}
                period={period}
                width={w}
              />
            ) : (
              <View style={{ height: (w * 420) / 300 }} />
            )}
            {!!a.note && (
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

/** En attendant le premier vote : les deux cartes du mois, encore à débloquer. */
export function MonthlyPlaceholder() {
  const w = useHalf();
  const now = new Date();
  const month = now.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  const next = new Date(now.getFullYear(), now.getMonth() + 1, 1).toLocaleDateString('fr-FR', { month: 'long' });
  return (
    <View style={[styles.wrap, { borderColor: C.border }]}>
      <Text style={styles.month}>{month.toUpperCase()}</Text>
      <View style={styles.row}>
        {(['joueur', 'gardien'] as const).map((c) => (
          <LockedCard key={c} title={LABEL[c]} icon={ICON[c]} width={w} label="À venir" />
        ))}
      </View>
      <Text style={styles.note}>Dévoilés début {next}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: C.card, borderRadius: R.md, borderWidth: 1, borderColor: C.gold, padding: S.md, gap: S.md },
  month: { color: C.gold, fontSize: 12, fontWeight: '800', letterSpacing: 2, textAlign: 'center' },
  row: { flexDirection: 'row', gap: S.sm, justifyContent: 'center' },
  note: { color: C.muted, fontSize: 12, textAlign: 'center' },
});

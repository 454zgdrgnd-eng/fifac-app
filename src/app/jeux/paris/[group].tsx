import { Stack, useLocalSearchParams } from 'expo-router';

import { BetCard } from '@/components/bet-card';
import { Empty, Loading, Screen, T } from '@/components/ui';
import { C } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { groupBets } from '@/lib/bets';
import { getPronos } from '@/lib/pronos';

/** Les paris ouverts d'une rubrique (une compétition, l'équipe de la semaine, les joueurs du mois…). */
export default function ParisGroupe() {
  const { group } = useLocalSearchParams<{ group: string }>();
  const { data, loading, refresh, refreshing } = useLoad(getPronos);
  if (loading && !data) return <Loading />;
  if (!data) return null;
  const g = groupBets(
    data.bets.filter((b) => b.open),
    (id) => data.tNames[id] ?? null,
    (id) => data.fNames[id] ?? null,
  ).find((x) => x.group.key === group);
  if (!g) return <Empty icon="lock-closed-outline" title="Plus de prono ouvert ici" text="Retrouve-les dans Anciens pronos." />;
  const left = g.items.filter((b) => !b.mine).length;

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <Stack.Screen options={{ title: g.group.title }} />
      <T variant="small" style={{ color: C.muted, textAlign: 'center' }}>
        {left ? `${left} prono${left > 1 ? 's' : ''} à jouer` : 'Tu as tout joué ✓'} · une fois validé, un prono ne change plus.
      </T>
      {[...g.items.filter((b) => !b.mine), ...g.items.filter((b) => b.mine)].map((b) => (
        <BetCard key={b.bet.id} b={b} />
      ))}
    </Screen>
  );
}

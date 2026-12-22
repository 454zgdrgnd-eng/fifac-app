import { router } from 'expo-router';

import { ChanceRow, keeperLine, seasonLine, StatsLegend } from '@/components/season-lines';
import { Card, Empty, Loading, Screen, SectionTitle, T } from '@/components/ui';
import { SEASON } from '@/config';
import { C, S } from '@/constants/theme';
import { useAdminGuard } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { getSeason, type SeasonPlayer } from '@/lib/season';

/**
 * Président seulement : les chances de chacun au Ballon d'Or et à la Main d'Or, calculées sur les stats de l'appli.
 * Une aide à la décision : les joueurs ne voient que les stats, sans pourcentage.
 */
export default function CourseTrophees() {
  const ok = useAdminGuard();
  const { data, refresh, refreshing } = useLoad(getSeason);
  if (!ok || !data) return <Loading />;
  const open = (p: SeasonPlayer) => router.push({ pathname: '/joueur/[id]', params: { id: p.profileId ?? p.key } });
  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <T variant="small" style={{ color: C.muted }}>
        Saison {SEASON.label}. Visible par toi seul. Le calcul ne voit que les stats de l&apos;appli (titres, buts, notes, TOTW…) : le
        dernier mot reste le tien.
      </T>
      <SectionTitle>Ballon d&apos;Or</SectionTitle>
      {data.ballonDor.length ? (
        <Card style={{ gap: S.md }}>
          {data.ballonDor.slice(0, 15).map((p, i) => (
            <ChanceRow key={p.key} rank={i + 1} p={p} chance={p.chance} extra={seasonLine(p, false)} onPress={() => open(p)} />
          ))}
          <StatsLegend />
        </Card>
      ) : (
        <Empty icon="trophy-outline" title="Personne n'est encore classé" />
      )}
      <SectionTitle>Main d&apos;Or</SectionTitle>
      {data.mainDor.length ? (
        <Card style={{ gap: S.md }}>
          {data.mainDor.slice(0, 10).map((p, i) => (
            <ChanceRow key={p.key} rank={i + 1} p={p} chance={p.gloveChance} extra={keeperLine(p)} onPress={() => open(p)} />
          ))}
          <StatsLegend keeper />
        </Card>
      ) : (
        <Empty icon="hand-left-outline" title="Pas encore de gardien classé" />
      )}
    </Screen>
  );
}

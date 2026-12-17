import { DemoBanner, Empty, Loading, Screen, T } from '@/components/ui';
import { WeeklyPitch } from '@/components/weekly-pitch';
import { C } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { backend } from '@/lib/backend';
import type { SeasonTeam, WeeklyTeam } from '@/lib/types';

/** Team of the Year : les 6 meilleurs de la saison, choisis par le Président (la plus récente d'abord). */
export default function Toty() {
  const { data, loading, refreshing, refresh } = useLoad(() =>
    backend.list<SeasonTeam>('season_teams', { order: { column: 'created_at', ascending: false } }).catch(() => [] as SeasonTeam[]),
  );
  if (loading && !data) return <Loading />;
  const list = data ?? [];
  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <DemoBanner />
      {!list.length && <Empty icon="planet-outline" title="Pas encore de Team of the Year" text="Elle sera révélée en fin de saison." />}
      {list.map((st) => {
        const team: WeeklyTeam = { id: st.id, date: st.created_at, title: null, location: null, players: st.players, star_index: null };
        return (
          <WeeklyPitchBlock key={st.id} season={st.season}>
            <WeeklyPitch team={team} kind="toty" period={`Saison ${st.season}`} />
          </WeeklyPitchBlock>
        );
      })}
    </Screen>
  );
}

function WeeklyPitchBlock({ season, children }: { season: string; children: React.ReactNode }) {
  return (
    <>
      <T variant="h2" style={{ color: C.gold, textAlign: 'center' }}>
        Team of the Year {season}
      </T>
      {children}
    </>
  );
}

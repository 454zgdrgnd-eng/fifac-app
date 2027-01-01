import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Face } from '@/components/face';
import { Card, Chips, DemoBanner, Empty, Loading, Row, Screen, Segmented, T } from '@/components/ui';
import { WeeklyPitch } from '@/components/weekly-pitch';
import { C, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { getWeeklyTeams } from '@/lib/api';
import { findCareer, getCareersCached } from '@/lib/career';
import { normName } from '@/lib/names';
import { backend } from '@/lib/backend';
import type { SeasonTeam } from '@/lib/types';

function shortDate(iso: string) {
  return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

export default function EquipeSemaine() {
  const params = useLocalSearchParams<{ id?: string }>();
  const { data, loading, refreshing, refresh } = useLoad(getWeeklyTeams);
  const [picked, setPicked] = useState<string | null>(params.id ?? null);
  const [view, setView] = useState<'terrain' | 'selections'>('terrain');
  const careers = useLoad(getCareersCached);
  const toty = useLoad(() =>
    backend.list<SeasonTeam>('season_teams', { order: { column: 'created_at', ascending: false } }).catch(() => [] as SeasonTeam[]),
  );

  if (loading && !data) return <Loading />;
  if (!data?.length)
    return <Empty icon="people-outline" title="Pas encore d'équipe de la semaine" text="Elle sera publiée après le prochain five." />;

  const team = data.find((w) => w.id === picked) ?? data[0];

  // Sélections de chaque joueur, toutes semaines confondues. Un joueur = son compte ou son nom de l'historique
  // (le même joueur saisi sous son pseudo puis sous son nom ne compte qu'une fois), gardien et remplaçant compris.
  const tally = new Map<string, { name: string; id: string | null; n: number; keeper: number }>();
  for (const w of data) {
    const seen = new Set<string>();
    w.players.forEach((p, i) => {
      if (!p?.name || p.name === '—') return;
      const c = careers.data ? findCareer(careers.data, { name: p.name, profile_id: p.profile_id }) : null;
      const key = c?.profile.id ?? p.profile_id ?? `n:${normName(p.name)}`;
      if (seen.has(key)) return;
      seen.add(key);
      const t = tally.get(key) ?? {
        name: c?.cardName ?? p.name,
        id: c?.hasAccount ? c.profile.id : (p.profile_id ?? null),
        n: 0,
        keeper: 0,
      };
      t.n++;
      if (i === 0) t.keeper++; // case 0 = gardien
      tally.set(key, t);
    });
  }
  const recap = [...tally.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, 'fr'));

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <DemoBanner />
      {!!toty.data?.length && (
        <Card gold onPress={() => router.push('/toty')} link="Voir la TOTY" style={{ alignItems: 'center' }}>
          <T style={{ color: C.gold, fontWeight: '800' }}>🌍 Team of the Year {toty.data[0].season} ›</T>
        </Card>
      )}
      <Segmented<'terrain' | 'selections'>
        value={view}
        onChange={setView}
        options={[
          { value: 'terrain', label: 'Terrain' },
          { value: 'selections', label: 'Sélections' },
        ]}
      />

      {view === 'terrain' ? (
        <>
          <Chips
            value={team.id}
            onChange={setPicked}
            options={data.map((w, i) => ({ value: w.id, label: i === 0 ? `Cette semaine · ${shortDate(w.date)}` : shortDate(w.date) }))}
          />
          <View style={{ gap: 2, alignItems: 'center' }}>
            <T variant="h2">{team.title ?? 'Five'}</T>
            <T style={{ color: C.muted }}>
              {new Date(team.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}
              {team.location ? ` · ${team.location}` : ''}
            </T>
          </View>
          <WeeklyPitch team={team} />
        </>
      ) : (
        <>
          <View style={styles.stats}>
            <Stat value={data.length} label={data.length > 1 ? 'équipes publiées' : 'équipe publiée'} />
            <Stat value={recap.length} label={recap.length > 1 ? 'joueurs sélectionnés' : 'joueur sélectionné'} />
          </View>
          <Card style={{ gap: S.md }}>
            <T variant="label">Sélections dans l&apos;équipe de la semaine</T>
            {recap.map((r, i) => (
              <Row key={r.name + i}>
                <Text style={[styles.rank, i < 3 && { color: C.gold }]}>{i + 1}</Text>
                <Face name={r.name} id={r.id} size={32} />
                <View style={{ flex: 1 }}>
                  <T style={{ fontWeight: '700' }}>{r.name}</T>
                  {r.keeper > 0 && (
                    <T variant="small" style={{ color: C.muted }}>
                      {r.keeper === r.n ? 'Gardien' : `Dont ${r.keeper} fois gardien`}
                    </T>
                  )}
                </View>
                <T style={{ color: C.gold, fontWeight: '800' }}>
                  {r.n} sélection{r.n > 1 ? 's' : ''}
                </T>
              </Row>
            ))}
          </Card>
        </>
      )}
    </Screen>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <Card style={{ flex: 1, alignItems: 'center', gap: 2 }}>
      <Text style={styles.statValue}>{value}</Text>
      <T variant="small" style={{ color: C.muted, textAlign: 'center' }}>
        {label}
      </T>
    </Card>
  );
}

const styles = StyleSheet.create({
  stats: { flexDirection: 'row', gap: S.md },
  statValue: { color: C.gold, fontSize: 30, fontWeight: '900' },
  rank: { color: C.faint, width: 20, fontWeight: '800', textAlign: 'center' },
});

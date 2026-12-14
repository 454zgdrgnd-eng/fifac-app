import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { Face } from '@/components/face';
import { PersonCard } from '@/components/person-card';
import { Card, Chips, DemoBanner, Empty, Loading, Row, Screen, Segmented, T } from '@/components/ui';
import { WeeklyPitch } from '@/components/weekly-pitch';
import { C, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { useNames } from '@/hooks/use-names';
import { getWeeklyTeams } from '@/lib/api';
import { getCareersCached } from '@/lib/career';

function shortDate(iso: string) {
  return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

export default function EquipeSemaine() {
  const params = useLocalSearchParams<{ id?: string }>();
  const { data, loading, refreshing, refresh } = useLoad(getWeeklyTeams);
  const [picked, setPicked] = useState<string | null>(params.id ?? null);
  const [view, setView] = useState<'cartes' | 'terrain'>('cartes');
  const careers = useLoad(getCareersCached);
  const nameOf = useNames();
  const { width } = useWindowDimensions();
  const half = Math.floor((Math.min(width, 520) - 2 * S.lg - S.md) / 2);

  if (loading && !data) return <Loading />;
  if (!data?.length)
    return <Empty icon="people-outline" title="Pas encore d'équipe de la semaine" text="Elle sera publiée après le prochain five." />;

  const team = data.find((w) => w.id === picked) ?? data[0];

  // Joueurs les plus souvent dans l'équipe de la semaine
  const count = new Map<string, number>();
  data.forEach((w) => w.players.forEach((p) => p.name && count.set(p.name, (count.get(p.name) ?? 0) + 1)));
  const regulars = [...count.entries()]
    .filter(([, n]) => n > 1)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <DemoBanner />
      <Chips
        value={team.id}
        onChange={setPicked}
        options={data.map((w, i) => ({ value: w.id, label: i === 0 ? `Cette semaine · ${shortDate(w.date)}` : shortDate(w.date) }))}
      />
      <View style={{ gap: 2 }}>
        <T variant="h2">{team.title ?? 'Five'}</T>
        <T style={{ color: C.muted }}>
          {new Date(team.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}
          {team.location ? ` · ${team.location}` : ''}
        </T>
      </View>

      <Segmented<'cartes' | 'terrain'>
        value={view}
        onChange={setView}
        options={[
          { value: 'cartes', label: 'Cartes' },
          { value: 'terrain', label: 'Terrain' },
        ]}
      />
      {view === 'terrain' ? (
        <WeeklyPitch team={team} />
      ) : (
        <View style={styles.grid}>
          {team.players
            .map((p, i) => ({ p, i }))
            .filter(({ p }) => p?.name && p.name !== '—')
            .map(({ p, i }) => (
              <View key={i} style={{ width: half, gap: 4 }}>
                {careers.data ? (
                  <PersonCard
                    careers={careers.data}
                    name={p.name}
                    profileId={p.profile_id}
                    photo={p.photo_url}
                    typeId="semaine"
                    rating={p.totw?.rating}
                    period={`Five du ${shortDate(team.date)}`}
                    width={half}
                  />
                ) : (
                  <View style={{ height: (half * 420) / 300 }} />
                )}
              </View>
            ))}
        </View>
      )}

      {regulars.length > 0 && (
        <Card style={{ gap: S.md }}>
          <T variant="label">Les habitués de l&apos;équipe type</T>
          {regulars.map(([name, n]) => (
            <Row key={name} style={{ justifyContent: 'space-between' }}>
              <Face name={name} size={28} />
              <T style={{ fontWeight: '600', flex: 1 }}>{nameOf(name)}</T>
              <T style={{ color: C.gold, fontWeight: '800' }}>{n} sélections</T>
            </Row>
          ))}
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: S.md },
});

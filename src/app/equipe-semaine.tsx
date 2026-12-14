import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { MonthlyCard, MonthlyPlaceholder } from '@/components/monthly-card';
import { PersonCard } from '@/components/person-card';
import { Card, Chips, DemoBanner, Empty, Loading, Row, Screen, SectionTitle, Segmented, T } from '@/components/ui';
import { WeeklyPitch } from '@/components/weekly-pitch';
import { C, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { getWeeklyTeams } from '@/lib/api';
import { getCareersCached } from '@/lib/career';
import { getMonthlyAwards, monthLabel } from '@/lib/player-photo';

function shortDate(iso: string) {
  return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

export default function EquipeSemaine() {
  const params = useLocalSearchParams<{ id?: string }>();
  const { data, loading, refreshing, refresh } = useLoad(getWeeklyTeams);
  const monthly = useLoad(getMonthlyAwards);
  const [picked, setPicked] = useState<string | null>(params.id ?? null);
  const [view, setView] = useState<'cartes' | 'terrain'>('cartes');
  const careers = useLoad(getCareersCached);
  const { width } = useWindowDimensions();
  const half = Math.floor((Math.min(width, 520) - 2 * S.lg - S.md) / 2);

  if (loading && !data) return <Loading />;
  if (!data?.length && !monthly.data?.length)
    return <Empty icon="people-outline" title="Pas encore d'équipe de la semaine" text="Elle sera publiée après le prochain five." />;

  const months = [...new Set((monthly.data ?? []).map((m) => m.month))];
  const monthlyBlock = (
    <>
      <SectionTitle>Joueur et gardien du mois</SectionTitle>
      {months.length ? <MonthlyCard awards={(monthly.data ?? []).filter((m) => m.month === months[0])} /> : <MonthlyPlaceholder />}
      {months.length > 1 && (
        <Card style={{ gap: S.md }}>
          <T variant="label">Les mois précédents</T>
          {months.slice(1).map((mo) => (
            <View key={mo} style={{ gap: 2 }}>
              <T style={{ fontWeight: '800' }}>{monthLabel(mo)}</T>
              {(monthly.data ?? [])
                .filter((m) => m.month === mo)
                .map((m) => (
                  <T key={m.id} variant="small" style={{ color: C.muted }}>
                    {m.category === 'joueur' ? 'Joueur' : 'Gardien'} : {m.name}
                  </T>
                ))}
            </View>
          ))}
        </Card>
      )}
    </>
  );
  if (!data?.length)
    return (
      <Screen refreshing={refreshing} onRefresh={refresh}>
        {monthlyBlock}
      </Screen>
    );

  const team = data.find((w) => w.id === picked) ?? data[0];
  const star = team.star_index != null ? team.players[team.star_index] : null;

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
            // L'homme du five en premier
            .sort((a, b) => (b.i === team.star_index ? 1 : 0) - (a.i === team.star_index ? 1 : 0))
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
                {i === team.star_index && (
                  <Row style={{ justifyContent: 'center', gap: 4 }}>
                    <Ionicons name="star" size={12} color={C.gold} />
                    <T variant="small" style={{ color: C.gold, fontWeight: '800' }}>
                      Homme du five
                    </T>
                  </Row>
                )}
              </View>
            ))}
        </View>
      )}

      {star && (
        <Card gold>
          <Row>
            <Ionicons name="star" size={24} color={C.gold} />
            <View style={{ flex: 1 }}>
              <T variant="label" style={{ color: C.gold }}>
                Homme du five
              </T>
              <T variant="h3">{star.name}</T>
              {!!star.note && (
                <T variant="small" style={{ color: C.muted }}>
                  {star.note}
                </T>
              )}
            </View>
          </Row>
        </Card>
      )}

      {monthlyBlock}

      {regulars.length > 0 && (
        <Card style={{ gap: S.md }}>
          <T variant="label">Les habitués de l&apos;équipe type</T>
          {regulars.map(([name, n]) => (
            <Row key={name} style={{ justifyContent: 'space-between' }}>
              <T style={{ fontWeight: '600' }}>{name}</T>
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

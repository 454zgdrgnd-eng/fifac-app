import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { TournamentStatusPill } from '@/components/cards';
import { DraftFaceOff } from '@/components/draft-face-off';
import { AwardsView, MatchesView, StandingsView, TeamsView } from '@/components/tournament-views';
import { Button, Card, Chips, Empty, ErrorBox, Loading, Row, Screen, T } from '@/components/ui';
import { C } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { fmtDate, getTournamentBundle } from '@/lib/api';

type Tab = 'matchs' | 'classement' | 'equipes' | 'recompenses';

export default function TournoiScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: b, error, loading, refreshing, refresh } = useLoad(() => getTournamentBundle(id), [id], 30_000);
  const [tab, setTab] = useState<Tab>('matchs');

  if (loading && !b) return <Loading />;
  if (!b) return error ? <ErrorBox message={error} /> : <Empty title="Tournoi introuvable" />;
  const t = b.tournament;

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <Stack.Screen options={{ title: t.name }} />
      <Card gold>
        <Row style={{ justifyContent: 'space-between' }}>
          <TournamentStatusPill t={t} />
          {t.edition && <T style={{ color: C.gold, fontWeight: '700' }}>{t.edition}</T>}
        </Row>
        <T variant="h2">{t.name}</T>
        {!!t.winner_team_id && (
          <T style={{ color: C.gold, fontWeight: '800' }}>🏆 Champion : {b.teams.find((x) => x.id === t.winner_team_id)?.name}</T>
        )}
        <T style={{ color: C.muted }}>
          {fmtDate(t.date, true)}
          {t.location ? `\n${t.location}` : ''}
        </T>
        {t.referees && (
          <T variant="small" style={{ color: C.muted }}>
            Arbitrage : {t.referees}
          </T>
        )}
        {t.description && <T variant="small">{t.description}</T>}
        {t.registrations_open && (
          <Button
            title={t.price ? `S'inscrire · ${t.price}` : "S'inscrire"}
            icon="create-outline"
            onPress={() => router.push({ pathname: '/inscription', params: { t: t.id } })}
          />
        )}
      </Card>

      {t.status === 'a_venir' && b.teams.length === 2 && (
        <DraftFaceOff teams={[...b.teams].sort((x, y) => y.name.localeCompare(x.name))} players={b.players} />
      )}

      <Chips<Tab>
        value={tab}
        onChange={setTab}
        options={[
          { value: 'matchs', label: 'Matchs' },
          { value: 'classement', label: 'Classement' },
          { value: 'equipes', label: 'Équipes' },
          { value: 'recompenses', label: 'Récompenses' },
        ]}
      />

      {tab === 'matchs' && <MatchesView b={b} />}
      {tab === 'classement' && <StandingsView b={b} />}
      {tab === 'equipes' && <TeamsView b={b} />}
      {tab === 'recompenses' && <AwardsView b={b} />}
    </Screen>
  );
}

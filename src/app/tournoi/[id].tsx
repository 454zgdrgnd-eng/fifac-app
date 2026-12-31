import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';

import { TournamentStatusPill } from '@/components/cards';
import { DraftView } from '@/components/draft-view';
import { availableTabs, AwardsView, MatchesView, StandingsView, TeamsView } from '@/components/tournament-views';
import { Button, Card, Empty, Segmented, ErrorBox, Loading, Row, Screen, T } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { fmtDate, fmtPrice, getRegisteredNames, getTournamentBundle, isEightVsEight } from '@/lib/api';
import { CompIcon } from '@/components/comp-icon';
import { Face } from '@/components/face';
import { getCallups } from '@/lib/callups';
import { RegistrationBadge, registrationState, useSpots } from '@/components/registration-badge';

type Tab = 'matchs' | 'classement' | 'equipes' | 'recompenses' | 'inscrits';

export default function TournoiScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: b, error, loading, refreshing, refresh } = useLoad(() => getTournamentBundle(id), [id], 30_000);
  const regs = useLoad(() => getRegisteredNames(id), [id]);
  const callups = useLoad(() => getCallups(id), [id]);
  const [picked, setTab] = useState<Tab | null>(null);
  const spots = useSpots(true); // recompté à chaque ouverture

  if (loading && !b) return <Loading />;
  if (!b) return error ? <ErrorBox message={error} /> : <Empty title="Tournoi introuvable" />;
  const t = b.tournament;
  const reg = registrationState(t, spots);
  // 8 contre 8 en draft : deux équipes, un match. Pas de poules ni de classement.
  const draft = isEightVsEight(t.name) && b.teams.length === 2;
  // Seulement les onglets qui ont des données (pas de « matchs non saisis » ni de classement vide)
  const tabs: Tab[] = [...availableTabs(b), ...(regs.data?.length ? (['inscrits'] as const) : [])];
  const tab = picked && tabs.includes(picked) ? picked : tabs[0];
  const LABELS: Record<Tab, string> = {
    matchs: 'Matchs',
    classement: 'Classement',
    equipes: 'Équipes',
    recompenses: 'Récompenses',
    inscrits: `Inscrits (${regs.data?.length ?? 0})`,
  };

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <Stack.Screen options={{ title: t.name }} />
      <Card gold>
        <Row style={{ justifyContent: 'space-between' }}>
          <TournamentStatusPill t={t} />
          {t.edition && <T style={{ color: C.gold, fontWeight: '700' }}>{t.edition}</T>}
        </Row>
        <Row style={{ gap: S.md }}>
          <CompIcon name={t.name} size={48} />
          <T variant="h2" style={{ flex: 1 }}>
            {t.name}
          </T>
        </Row>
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
        <RegistrationBadge t={t} spots={spots} />
        {t.registrations_open && !t.selection && (
          <Button
            title={reg?.kind === 'full' ? "M'inscrire en liste d'attente" : t.price ? `S'inscrire · ${fmtPrice(t.price)}` : "S'inscrire"}
            icon={reg?.kind === 'full' ? 'lock-closed' : 'create-outline'}
            onPress={() => router.push({ pathname: '/inscription', params: { t: t.id } })}
          />
        )}
      </Card>

      {/* Sélection (Euro 2027…) : convocations publiées par la FIFAC */}
      {!!callups.data?.callups.length && (
        <Card onPress={() => router.push(`/convocations/${t.id}`)} style={{ gap: 4 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T variant="label" style={{ color: C.gold }}>
              📣 Convocations ({callups.data.callups.length})
            </T>
            <Text style={{ color: C.gold, fontWeight: '800' }}>Voir ›</Text>
          </Row>
          <T style={{ fontWeight: '800' }}>
            {callups.data.callups[0].final ? 'Liste finale' : `Dernière : convocation n°${callups.data.callups[0].number}`}
          </T>
          <T variant="small" style={{ color: C.muted }}>
            {callups.data.callups[0].list.length} convoqués · publiée le{' '}
            {new Date(callups.data.callups[0].published_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}
          </T>
        </Card>
      )}

      {draft ? (
        <DraftView b={b} />
      ) : (
        <>
          {tabs.length > 1 && <Segmented<Tab> value={tab!} onChange={setTab} options={tabs.map((x) => ({ value: x, label: LABELS[x] }))} />}

          {tab === 'matchs' && <MatchesView b={b} />}
          {tab === 'classement' && <StandingsView b={b} />}
          {tab === 'equipes' && <TeamsView b={b} />}
          {tab === 'recompenses' && <AwardsView b={b} />}
          {tab === 'inscrits' && (
            <Card style={{ gap: 6 }}>
              {regs.data?.map((r, i) => (
                <Row key={i}>
                  <Text style={{ color: C.faint, width: 22 }}>{i + 1}.</Text>
                  <Face name={r.full_name} size={26} />
                  <T>{r.full_name}</T>
                </Row>
              ))}
            </Card>
          )}
        </>
      )}
    </Screen>
  );
}

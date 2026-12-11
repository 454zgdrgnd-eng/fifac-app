import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { MatchStatusPill } from '@/components/cards';
import { Card, Empty, ErrorBox, Loading, Row, Screen, SectionTitle, T } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { fmtDate, getMatchBundle, isFinal } from '@/lib/api';
import type { Team } from '@/lib/types';

export default function MatchScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: b, error, loading, refreshing, refresh } = useLoad(() => getMatchBundle(id), [id], 15_000);
  if (loading && !b) return <Loading />;
  if (!b) return error ? <ErrorBox message={error} /> : <Empty title="Match introuvable" />;

  const { match: m, home, away, players, goals } = b;
  const played = m.status !== 'a_venir';
  const official = players.find((p) => p.id === m.motm_player_id);
  const final = isFinal(m.stage);

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <Stack.Screen options={{ title: m.stage }} />

      <Card style={{ alignItems: 'center', paddingVertical: S.xl, gap: S.md }}>
        <MatchStatusPill match={m} />
        <Row style={{ width: '100%', justifyContent: 'space-between' }}>
          <TeamBlock team={home} />
          <Text style={styles.bigScore}>{played ? `${m.home_score} - ${m.away_score}` : 'vs'}</Text>
          <TeamBlock team={away} />
        </Row>
        {!!m.penalties && <T style={{ color: C.gold, fontWeight: '800' }}>{m.penalties}</T>}
        <T variant="small" style={{ color: C.muted }}>
          {[b.tournament?.name, b.tournament?.edition].filter(Boolean).join(' · ')}
          {m.kickoff ? ` · ${fmtDate(m.kickoff, true)}` : ''}
        </T>
      </Card>

      {goals.length > 0 && (
        <>
          <SectionTitle>Buteurs</SectionTitle>
          <Card>
            {goals.map((g) => {
              const p = players.find((x) => x.id === g.player_id);
              const isHome = g.team_id === m.home_team_id;
              return (
                <Row key={g.id} style={{ justifyContent: isHome ? 'flex-start' : 'flex-end' }}>
                  {isHome && <Ionicons name="football" size={14} color={C.gold} />}
                  <T style={{ fontWeight: '600' }}>{p?.name ?? '?'}</T>
                  {g.minute != null && (
                    <T variant="small" style={{ color: C.muted }}>
                      {g.minute}&apos;
                    </T>
                  )}
                  {!isHome && <Ionicons name="football" size={14} color={C.gold} />}
                </Row>
              );
            })}
          </Card>
        </>
      )}

      {official && (
        <Card gold>
          <Row>
            <Ionicons name="star" size={22} color={C.gold} />
            <View>
              <T variant="label" style={{ color: C.gold }}>
                {final ? 'MVP de la finale' : 'Homme du match'}
              </T>
              <T variant="h3">{official.name}</T>
              <T variant="small" style={{ color: C.muted }}>
                {final ? 'Voté par les organisateurs' : "Désigné par l'arbitre"}
              </T>
            </View>
          </Row>
        </Card>
      )}

    </Screen>
  );
}

function TeamBlock({ team }: { team: Team | null }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 8 }}>
      <View style={[styles.crest, { borderColor: team?.color ?? C.border }]}>
        <Text style={styles.crestText}>{team?.name.slice(0, 3).toUpperCase() ?? '?'}</Text>
      </View>
      <T variant="h3" numberOfLines={1}>
        {team?.name ?? '?'}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  bigScore: { color: C.text, fontSize: 40, fontWeight: '900', fontVariant: ['tabular-nums'], paddingHorizontal: S.sm },
  crest: { width: 58, height: 58, borderRadius: 29, borderWidth: 3, alignItems: 'center', justifyContent: 'center', backgroundColor: C.cardAlt },
  crestText: { color: C.text, fontWeight: '900', fontSize: 15 },
});

import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { MatchStatusPill } from '@/components/cards';
import { Card, Empty, ErrorBox, Loading, Row, Screen, SectionTitle, T, TeamDot } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { fmtDate, getMatchBundle, isFinal, myVote, tallyVotes, voteMotm } from '@/lib/api';
import type { Player, Team } from '@/lib/types';

function notify(title: string, msg: string) {
  if (Platform.OS === 'web') window.alert(`${title}\n${msg}`);
  else Alert.alert(title, msg);
}

export default function MatchScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: b, error, loading, refreshing, refresh, reload } = useLoad(() => getMatchBundle(id), [id], 15_000);
  const [voted, setVoted] = useState<string | null>(null);
  const [sending, setSending] = useState<string | null>(null);

  useEffect(() => {
    myVote(id).then(setVoted);
  }, [id]);

  if (loading && !b) return <Loading />;
  if (!b) return error ? <ErrorBox message={error} /> : <Empty title="Match introuvable" />;

  const { match: m, home, away, players, goals, votes } = b;
  const played = m.status !== 'a_venir';
  const tally = tallyVotes(votes);
  const totalVotes = votes.length;
  const official = players.find((p) => p.id === m.motm_player_id);
  const showResults = !!voted || !m.motm_vote_open;
  const final = isFinal(m.stage);

  const vote = async (p: Player) => {
    setSending(p.id);
    try {
      await voteMotm(m.id, p.id);
      setVoted(p.id);
      reload();
    } catch (e) {
      notify('Vote impossible', e instanceof Error && e.message.includes('Déjà') ? 'Tu as déjà voté pour ce match.' : String(e));
    } finally {
      setSending(null);
    }
  };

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
        <T variant="small" style={{ color: C.muted }}>
          {b.tournament?.name} · {fmtDate(m.kickoff, true)}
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
              {!final && (
                <T variant="small" style={{ color: C.muted }}>
                  Désigné par l&apos;arbitre
                </T>
              )}
            </View>
          </Row>
        </Card>
      )}

      {final && (m.motm_vote_open || totalVotes > 0) && (
        <>
          <SectionTitle>
            Vote du public {totalVotes > 0 ? `· ${totalVotes} vote${totalVotes > 1 ? 's' : ''}` : ''}
          </SectionTitle>
          {m.motm_vote_open && !voted && (
            <T variant="small" style={{ color: C.muted, marginTop: -S.sm }}>
              Choisis ton homme du match (1 vote par téléphone).
            </T>
          )}
          {[home, away].map((team) =>
            team ? (
              <Card key={team.id} style={{ gap: S.sm }}>
                <Row>
                  <TeamDot color={team.color} />
                  <T variant="label">{team.name}</T>
                </Row>
                {players
                  .filter((p) => p.team_id === team.id)
                  .sort((a, z) => (tally.get(z.id) ?? 0) - (tally.get(a.id) ?? 0))
                  .map((p) => (
                    <VoteRow
                      key={p.id}
                      player={p}
                      count={tally.get(p.id) ?? 0}
                      total={totalVotes}
                      showResults={showResults}
                      mine={voted === p.id}
                      canVote={m.motm_vote_open && !voted}
                      sending={sending === p.id}
                      onVote={() => vote(p)}
                    />
                  ))}
              </Card>
            ) : null,
          )}
        </>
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

function VoteRow(props: {
  player: Player;
  count: number;
  total: number;
  showResults: boolean;
  mine: boolean;
  canVote: boolean;
  sending: boolean;
  onVote: () => void;
}) {
  const pct = props.total ? Math.round((props.count / props.total) * 100) : 0;
  return (
    <Pressable
      disabled={!props.canVote || props.sending}
      onPress={props.onVote}
      style={({ pressed }) => [styles.voteRow, props.mine && { borderColor: C.gold }, pressed && { opacity: 0.7 }]}>
      {props.showResults && <View style={[styles.voteBar, { width: `${pct}%` }]} />}
      <Row style={{ justifyContent: 'space-between', flex: 1 }}>
        <Row>
          {props.mine && <Ionicons name="checkmark-circle" size={16} color={C.gold} />}
          <T style={{ fontWeight: props.mine ? '800' : '500' }}>{props.player.name}</T>
        </Row>
        {props.showResults ? (
          <T variant="small" style={{ color: C.muted, fontVariant: ['tabular-nums'] }}>
            {pct}%
          </T>
        ) : (
          props.canVote && <Ionicons name={props.sending ? 'hourglass-outline' : 'radio-button-off'} size={18} color={C.gold} />
        )}
      </Row>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bigScore: { color: C.text, fontSize: 40, fontWeight: '900', fontVariant: ['tabular-nums'], paddingHorizontal: S.sm },
  crest: { width: 58, height: 58, borderRadius: 29, borderWidth: 3, alignItems: 'center', justifyContent: 'center', backgroundColor: C.cardAlt },
  crestText: { color: C.text, fontWeight: '900', fontSize: 15 },
  voteRow: {
    minHeight: 44,
    borderRadius: R.sm,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.cardAlt,
    paddingHorizontal: S.md,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  voteBar: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: C.goldSoft },
});

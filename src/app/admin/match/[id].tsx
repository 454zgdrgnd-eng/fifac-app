import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, Card, Chips, Empty, Field, Loading, Row, Screen, SectionTitle, T, TeamDot } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { confirm, toast } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { castOrganizerVote, getMatchBundle, getMe, isFinal, tallyVotes } from '@/lib/api';
import { backend } from '@/lib/backend';
import type { MatchPrivate, MatchStatus, Player } from '@/lib/types';

export default function AdminMatch() {
  const me = useLoad(getMe);
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: b, reload } = useLoad(() => getMatchBundle(id), [id], 10_000);
  const [scorerTeam, setScorerTeam] = useState<string | null>(null);
  const [scorer, setScorer] = useState<string | null>(null);
  const [minute, setMinute] = useState('');

  if (!me.data || !b) return <Loading />;
  const { match: m, home, away, players, goals, votes } = b;
  const isAdmin = me.data.isAdmin;
  // Accès : admins, ou arbitre désigné pour cette compétition
  if (!isAdmin && !me.data.refTournaments.includes(m.tournament_id)) {
    return <Empty icon="lock-closed-outline" title="Accès réservé" text="Seuls les arbitres de cette compétition et la FIFAC peuvent tenir la feuille de match." />;
  }

  const run = async (fn: () => Promise<void>) => {
    try {
      await fn();
      reload();
    } catch (e) {
      toast('Erreur', e instanceof Error ? e.message : String(e));
    }
  };

  const setScore = (side: 'home' | 'away', delta: number) => {
    const key = side === 'home' ? 'home_score' : 'away_score';
    const v = Math.max(0, m[key] + delta);
    return run(() => backend.update('matches', m.id, { [key]: v }));
  };

  const addGoal = () =>
    run(async () => {
      if (!scorer || !scorerTeam) return;
      await backend.insert('goals', {
        match_id: m.id,
        player_id: scorer,
        team_id: scorerTeam,
        minute: minute ? parseInt(minute, 10) : null,
      });
      const key = scorerTeam === m.home_team_id ? 'home_score' : 'away_score';
      await backend.update('matches', m.id, { [key]: m[key] + 1, status: m.status === 'a_venir' ? 'en_direct' : m.status });
      setScorer(null);
      setMinute('');
    });

  const removeGoal = (goalId: string, teamId: string) =>
    run(async () => {
      await backend.remove('goals', goalId);
      const key = teamId === m.home_team_id ? 'home_score' : 'away_score';
      await backend.update('matches', m.id, { [key]: Math.max(0, m[key] - 1) });
    });

  const final = isFinal(m.stage);
  const tally = tallyVotes(votes);
  const ranked = final ? [...players].sort((a, z) => (tally.get(z.id) ?? 0) - (tally.get(a.id) ?? 0)) : players;

  return (
    <Screen>
      <Stack.Screen options={{ title: `${home?.name ?? ''} – ${away?.name ?? ''}` }} />

      <Card style={{ gap: S.md }}>
        <T variant="label">Statut</T>
        <Chips<MatchStatus>
          value={m.status}
          onChange={(v) => run(() => backend.update('matches', m.id, { status: v }))}
          options={[
            { value: 'a_venir', label: 'À venir' },
            { value: 'en_direct', label: '🔴 En direct' },
            { value: 'termine', label: 'Terminé' },
          ]}
        />
      </Card>

      <Card>
        <Row style={{ justifyContent: 'space-around' }}>
          {(['home', 'away'] as const).map((side) => {
            const team = side === 'home' ? home : away;
            const score = side === 'home' ? m.home_score : m.away_score;
            return (
              <View key={side} style={{ alignItems: 'center', gap: S.sm }}>
                <Row>
                  <TeamDot color={team?.color} />
                  <T variant="h3">{team?.name}</T>
                </Row>
                <Text style={styles.score}>{score}</Text>
                <Row>
                  <Stepper icon="remove" onPress={() => setScore(side, -1)} />
                  <Stepper icon="add" onPress={() => setScore(side, 1)} />
                </Row>
              </View>
            );
          })}
        </Row>
        <T variant="small" style={{ color: C.faint, textAlign: 'center', marginTop: S.sm }}>
          Ajouter un but ci-dessous met aussi le score à jour.
        </T>
      </Card>

      <SectionTitle>Ajouter un but</SectionTitle>
      <Card style={{ gap: S.md }}>
        <Chips
          value={scorerTeam}
          onChange={(v) => {
            setScorerTeam(v);
            setScorer(null);
          }}
          options={[home, away].filter((t) => !!t).map((t) => ({ value: t!.id, label: t!.name }))}
        />
        {scorerTeam && (
          <Chips
            value={scorer}
            onChange={setScorer}
            options={players.filter((p) => p.team_id === scorerTeam).map((p) => ({ value: p.id, label: p.name }))}
          />
        )}
        <Field label="Minute (optionnel)" value={minute} onChangeText={setMinute} keyboardType="number-pad" />
        <Button title="But !" icon="football" onPress={addGoal} disabled={!scorer} />
      </Card>

      {goals.length > 0 && (
        <Card>
          {goals.map((g) => (
            <Row key={g.id} style={{ justifyContent: 'space-between' }}>
              <T>
                ⚽ {players.find((p) => p.id === g.player_id)?.name}
                {g.minute != null ? ` (${g.minute}')` : ''}
              </T>
              <Pressable hitSlop={10} onPress={() => confirm('Annuler ce but ?', '', () => removeGoal(g.id, g.team_id))}>
                <Ionicons name="close-circle-outline" size={20} color={C.live} />
              </Pressable>
            </Row>
          ))}
        </Card>
      )}

      <SectionTitle>{final ? 'MVP de la finale · vote des organisateurs' : "Homme du match (choix de l'arbitre)"}</SectionTitle>
      {final && !isAdmin ? (
        <Card>
          <T style={{ color: C.muted }}>Le MVP de la finale est voté par les organisateurs de la FIFAC.</T>
        </Card>
      ) : (
        <Card style={{ gap: S.md }}>
          <T variant="small" style={{ color: C.muted }}>
            {final
              ? `Touche un joueur pour voter (1 voix par organisateur, modifiable). ${votes.length} vote${votes.length > 1 ? 's' : ''} pour l'instant.`
              : "Touche le joueur choisi par l'arbitre."}
          </T>
          {ranked.map((p) => {
            const on = m.motm_player_id === p.id;
            const mine = final && votes.some((v) => v.voter_id === me.data?.userId && v.player_id === p.id);
            const n = tally.get(p.id) ?? 0;
            return (
              <Pressable
                key={p.id}
                onPress={() =>
                  run(() => (final ? castOrganizerVote(m.id, p.id) : backend.update('matches', m.id, { motm_player_id: on ? null : p.id })))
                }
                style={[styles.pick, (final ? mine : on) && { borderColor: C.gold, backgroundColor: C.goldSoft }]}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Row>
                    {on && <Ionicons name="star" size={16} color={C.gold} />}
                    <T style={{ fontWeight: on || mine ? '800' : '500' }}>{p.name}</T>
                    {mine && (
                      <T variant="small" style={{ color: C.gold }}>
                        mon vote
                      </T>
                    )}
                  </Row>
                  {final && n > 0 && (
                    <T variant="small" style={{ color: C.muted }}>
                      {n} voix
                    </T>
                  )}
                </Row>
              </Pressable>
            );
          })}
          {final && ranked[0] && (tally.get(ranked[0].id) ?? 0) > 0 && (
            <Button
              title={m.motm_player_id === ranked[0].id ? `MVP validé : ${ranked[0].name}` : `Valider le MVP : ${ranked[0].name}`}
              icon="star"
              variant={m.motm_player_id === ranked[0].id ? 'ghost' : 'gold'}
              onPress={() => run(() => backend.update('matches', m.id, { motm_player_id: ranked[0].id }))}
            />
          )}
        </Card>
      )}

      <PrivatePicks matchId={m.id} players={ranked} />

      {isAdmin && (
      <Button
        title="Supprimer le match"
        variant="danger"
        icon="trash-outline"
        onPress={() => confirm('Supprimer ce match ?', 'Buts et votes seront supprimés.', () => run(() => backend.remove('matches', m.id)))}
      />
      )}
    </Screen>
  );
}

/** Défenseur et gardien du match : comptent dans les classements, jamais affichés aux joueurs. */
function PrivatePicks({ matchId, players }: { matchId: string; players: Player[] }) {
  const { data, reload } = useLoad(() => backend.get<MatchPrivate>('match_private', matchId), [matchId]);
  const save = async (field: 'defender_id' | 'keeper_id', playerId: string) => {
    try {
      const next = data?.[field] === playerId ? null : playerId;
      await backend.upsert('match_private', { id: matchId, defender_id: data?.defender_id ?? null, keeper_id: data?.keeper_id ?? null, [field]: next });
      reload();
    } catch (e) {
      toast('Erreur', e instanceof Error ? e.message : String(e));
    }
  };
  return (
    <>
      <SectionTitle>Défenseur et gardien du match</SectionTitle>
      <Card style={{ gap: S.md }}>
        <Row>
          <Ionicons name="lock-closed" size={14} color={C.gold} />
          <T variant="small" style={{ color: C.gold, flex: 1 }}>
            Privé : compte dans les classements, jamais affiché aux joueurs.
          </T>
        </Row>
        {(
          [
            ['defender_id', 'Défenseur du match', 'shield-outline'],
            ['keeper_id', 'Gardien du match', 'hand-left-outline'],
          ] as const
        ).map(([field, label, icon]) => (
          <View key={field} style={{ gap: S.sm }}>
            <Row>
              <Ionicons name={icon} size={16} color={C.muted} />
              <T style={{ fontWeight: '700' }}>{label}</T>
            </Row>
            <View style={styles.wrap}>
              {players.map((p) => {
                const on = data?.[field] === p.id;
                return (
                  <Pressable key={p.id} onPress={() => save(field, p.id)} style={[styles.chip, on && { borderColor: C.gold, backgroundColor: C.goldSoft }]}>
                    <Text style={{ color: on ? C.gold : C.text, fontWeight: on ? '800' : '500', fontSize: 13 }}>{p.name}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))}
      </Card>
    </>
  );
}

function Stepper({ icon, onPress }: { icon: 'add' | 'remove'; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.stepper, pressed && { opacity: 0.6 }]}>
      <Ionicons name={icon} size={22} color={C.gold} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  score: { color: C.text, fontSize: 56, fontWeight: '900', fontVariant: ['tabular-nums'] },
  stepper: { width: 48, height: 44, borderRadius: R.sm, borderWidth: 1, borderColor: C.border, backgroundColor: C.cardAlt, alignItems: 'center', justifyContent: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { borderWidth: 1, borderColor: C.border, borderRadius: R.pill, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: C.cardAlt },
  pick: { borderWidth: 1, borderColor: C.border, borderRadius: R.sm, padding: S.md, backgroundColor: C.cardAlt },
});

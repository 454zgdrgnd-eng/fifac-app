import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, Card, Empty, Loading, Row, Screen, T } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { confirm, toast, useAdminGuard } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { tap } from '@/lib/haptics';
import { cardsLine, getCallup, isLive, publishResult, scorersLine, startLive, updateLive } from '@/lib/callups';
import type { Callup, CallupCard, CallupPlayer, CallupScorer } from '@/lib/types';

type Mode = 'but' | 'jaune' | 'rouge';

/**
 * Match de la sélection en direct (Président) : score, nos buteurs et nos cartons.
 * Pas de notification pendant le match ; « Terminer » publie le résultat et prévient tout le monde.
 */
export default function SelectionMatch() {
  const ok = useAdminGuard();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, reload } = useLoad(() => getCallup(id), [id]);
  const [mode, setMode] = useState<Mode>('but');
  const [ending, setEnding] = useState(false);
  const [motm, setMotm] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Annuler la dernière action : l'état d'avant, gardé en mémoire
  const [history, setHistory] = useState<Pick<Callup, 'our_score' | 'their_score' | 'scorers' | 'cards'>[]>([]);

  if (!ok || (data === undefined && !data)) return <Loading />;
  if (!data) return <Empty title="Convocation introuvable" />;
  const c = data.callup;
  const opp = c.opponent || 'Adversaire';
  const ours = c.our_score ?? 0;
  const theirs = c.their_score ?? 0;
  const scorers: CallupScorer[] = c.scorers ?? [];
  const cards: CallupCard[] = c.cards ?? [];
  // Les joueurs du match : convoqués et réservistes qui n'ont pas décliné
  const players = c.players.filter((p) => p.response !== 'non');
  const short = (name: string) => {
    const f = name.split(' ')[0];
    return players.filter((p) => p.name.split(' ')[0] === f).length > 1 ? name : f;
  };

  const save = async (patch: Pick<Callup, 'our_score' | 'their_score' | 'scorers' | 'cards'>) => {
    setHistory((h) => [...h.slice(-30), { our_score: ours, their_score: theirs, scorers, cards }]);
    try {
      await updateLive(c, patch);
      reload();
    } catch (e) {
      toast('Erreur', e instanceof Error ? e.message : String(e));
    }
  };
  const undo = async () => {
    const prev = history[history.length - 1];
    if (!prev) return;
    setHistory((h) => h.slice(0, -1));
    await updateLive(c, prev).catch(() => {});
    reload();
  };

  const tapPlayer = (p: CallupPlayer) => {
    tap();
    if (mode === 'but') {
      const exists = scorers.find((s) => s.name === p.name);
      const next = exists
        ? scorers.map((s) => (s.name === p.name ? { ...s, goals: s.goals + 1 } : s))
        : [...scorers, { name: p.name, profile_id: p.profile_id, goals: 1 }];
      return save({ our_score: ours + 1, their_score: theirs, scorers: next, cards });
    }
    return save({
      our_score: ours,
      their_score: theirs,
      scorers,
      cards: [...cards, { name: p.name, profile_id: p.profile_id, color: mode }],
    });
  };

  const goalsOf = (p: CallupPlayer) => scorers.find((s) => s.name === p.name)?.goals ?? 0;
  const cardsOf = (p: CallupPlayer) => cards.filter((k) => k.name === p.name);

  const finish = () =>
    confirm('Terminer le match ?', `FIFAC ${ours} – ${theirs} ${opp}. Tout le monde reçoit une notification avec le score.`, async () => {
      setBusy(true);
      try {
        const m = players.find((p) => p.name === motm) ?? null;
        await publishResult(c, ours, theirs, scorers, m ? { name: m.name, profile_id: m.profile_id } : null);
        toast('Match terminé 🏁', 'Le résultat est publié.');
        router.back();
      } catch (e) {
        toast('Erreur', e instanceof Error ? e.message : String(e));
      } finally {
        setBusy(false);
      }
    });

  return (
    <Screen>
      <Stack.Screen options={{ title: c.final ? 'Liste finale · Match' : `Convocation n°${c.number} · Match` }} />

      {/* Tableau d'affichage */}
      <Card gold style={{ gap: S.sm }}>
        <Text style={[styles.status, { color: isLive(c) ? C.live : C.muted }]}>
          {c.result_at ? '🏁 TERMINÉ' : isLive(c) ? '🔴 EN DIRECT' : 'À JOUER'}
        </Text>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text style={styles.team}>FIFAC</Text>
          <Text style={styles.score}>{ours}</Text>
        </Row>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text style={styles.team} numberOfLines={1}>
            {opp}
          </Text>
          <Row style={{ gap: S.sm }}>
            {isLive(c) && (
              <>
                <Pressable
                  hitSlop={6}
                  style={styles.mini}
                  onPress={() => theirs > 0 && save({ our_score: ours, their_score: theirs - 1, scorers, cards })}
                  accessibilityLabel="Retirer un but adverse">
                  <Ionicons name="remove" size={18} color={C.muted} />
                </Pressable>
                <Pressable
                  hitSlop={6}
                  style={[styles.mini, { borderColor: C.live }]}
                  onPress={() => save({ our_score: ours, their_score: theirs + 1, scorers, cards })}
                  accessibilityLabel="But adverse">
                  <Ionicons name="add" size={18} color={C.live} />
                </Pressable>
              </>
            )}
            <Text style={styles.score}>{theirs}</Text>
          </Row>
        </Row>
        {!!scorersLine(c) && <T>⚽ {scorersLine(c)}</T>}
        {!!cardsLine(c) && <T>{cardsLine(c)}</T>}
      </Card>

      {!isLive(c) && !c.result_at && (
        <>
          <T variant="small" style={{ color: C.muted }}>
            Au coup d&apos;envoi, le score s&apos;affiche en direct sur l&apos;Accueil (sans notification). À la fin, tout le monde est
            prévenu.
          </T>
          <Button
            title="Coup d'envoi"
            icon="play"
            onPress={() =>
              startLive(c)
                .then(reload)
                .catch((e) => toast('Erreur', e instanceof Error ? e.message : String(e)))
            }
          />
        </>
      )}

      {isLive(c) && !ending && (
        <>
          {/* Mode : un appui sur un joueur = un but, ou un carton */}
          <Row style={{ gap: S.sm }}>
            {(
              [
                ['but', '⚽ But'],
                ['jaune', '🟨 Jaune'],
                ['rouge', '🟥 Rouge'],
              ] as const
            ).map(([m, label]) => (
              <Pressable key={m} onPress={() => setMode(m)} style={[styles.mode, mode === m && styles.modeOn]}>
                <Text style={[styles.modeText, mode === m && { color: '#1B1405' }]}>{label}</Text>
              </Pressable>
            ))}
          </Row>
          <View style={styles.grid}>
            {players.map((p) => {
              const g = goalsOf(p);
              const ks = cardsOf(p);
              return (
                <Pressable key={p.id} onPress={() => tapPlayer(p)} style={({ pressed }) => [styles.player, pressed && { opacity: 0.6 }]}>
                  <Text style={styles.playerName} numberOfLines={1}>
                    {short(p.name)}
                  </Text>
                  <Text style={styles.playerStats}>
                    {g ? `⚽${g > 1 ? `×${g}` : ''} ` : ''}
                    {ks.map((k) => (k.color === 'rouge' ? '🟥' : '🟨')).join('')}
                    {!g && !ks.length ? (p.role === 'reserviste' ? 'réserviste' : ' ') : ''}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {history.length > 0 && <Button title="Annuler la dernière action" icon="arrow-undo" variant="ghost" onPress={undo} />}
          <Button title="Fin du match" icon="flag" variant="danger" onPress={() => setEnding(true)} />
        </>
      )}

      {/* Fin : homme du match (facultatif), puis publication + notification */}
      {isLive(c) && ending && (
        <Card style={{ gap: S.sm }}>
          <T variant="label">⭐ Homme du match (facultatif)</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: S.xs }}>
            {players.map((p) => (
              <Pressable
                key={p.id}
                onPress={() => setMotm(motm === p.name ? null : p.name)}
                style={[styles.chip, motm === p.name && { borderColor: C.gold, backgroundColor: C.goldSoft }]}>
                <Text style={[styles.chipText, motm === p.name && { color: C.gold }]}>{short(p.name)}</Text>
              </Pressable>
            ))}
          </View>
          <Button title={`Terminer · FIFAC ${ours} – ${theirs} ${opp}`} icon="flag" loading={busy} onPress={finish} />
          <Button title="Retour au match" variant="ghost" onPress={() => setEnding(false)} />
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  status: { fontSize: 13, fontWeight: '900', letterSpacing: 1.2 },
  team: { color: C.text, fontSize: 20, fontWeight: '800', flexShrink: 1 },
  score: { color: C.text, fontSize: 40, fontWeight: '900', fontVariant: ['tabular-nums'], minWidth: 40, textAlign: 'right' },
  mini: {
    width: 36,
    height: 36,
    borderRadius: R.sm,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mode: { flex: 1, paddingVertical: 10, borderRadius: R.md, borderWidth: 1, borderColor: C.border, alignItems: 'center' },
  modeOn: { backgroundColor: C.gold, borderColor: C.gold },
  modeText: { color: C.text, fontWeight: '800' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: S.sm },
  player: {
    width: '31%',
    minHeight: 64,
    padding: S.sm,
    borderRadius: R.md,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    justifyContent: 'center',
    gap: 2,
  },
  playerName: { color: C.text, fontWeight: '800', fontSize: 14 },
  playerStats: { color: C.muted, fontSize: 13 },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: C.border },
  chipText: { color: C.text, fontSize: 13, fontWeight: '700' },
});

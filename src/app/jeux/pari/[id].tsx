import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { BetPicker } from '@/components/bet-picker';
import { Face } from '@/components/face';
import { OddsEditor, type OddsItem } from '@/components/odds-editor';
import { Button, Card, Empty, Loading, Row, Screen, SectionTitle, T, type IconName } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { confirm, toast } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { fmtDate, getMe } from '@/lib/api';
import {
  BET_TEMPLATES,
  closeBet,
  deleteBet,
  getBet,
  getPlayerChoices,
  labelOf,
  placeBet,
  pointsFor,
  setOdds,
  ruleOf,
  reopenSettlement,
  settleBet,
} from '@/lib/bets';
import { success } from '@/lib/haptics';

/** Un pari : on choisit, on valide (définitif). Le président ferme les paris et donne la bonne réponse. */
export default function Pari() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading, reload } = useLoad(() => getBet(id), [id]);
  // Joueurs proposés : ceux de la compétition, du five ou de la saison concernés
  const players = useLoad(async () => {
    const v = (await getBet(id)).view;
    return v ? getPlayerChoices(v.bet) : [];
  }, [id]);
  const me = useLoad(getMe);
  const [picks, setPicks] = useState<string[]>([]);
  const [answer, setAnswer] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  if ((loading && !data) || !players.data) return <Loading />;
  const v = data?.view;
  if (!v) return <Empty icon="help-circle-outline" title="Prono introuvable" text="Il a peut-être été supprimé." />;
  const { bet, mine, open } = v;
  const tpl = BET_TEMPLATES[bet.category];
  const isPlayers = bet.kind === 'players';
  const label = (p: string) => labelOf(data.careers, bet, p);
  const admin = !!me.data?.isStaff;
  const right = new Set((bet.answer ?? []).map(label));

  const validate = () =>
    confirm('Valider ton prono ?', 'Une fois validé, tu ne pourras plus le changer.', async () => {
      setBusy(true);
      try {
        await placeBet(bet, picks);
        success();
        reload();
      } catch (e) {
        toast('Oups', e instanceof Error ? e.message : String(e));
      } finally {
        setBusy(false);
      }
    });

  const run = async (fn: () => Promise<void>) => {
    try {
      await fn();
      reload();
    } catch (e) {
      toast('Erreur', e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <Screen refreshing={false} onRefresh={reload}>
      <Stack.Screen options={{ title: tpl.label }} />
      <Card gold style={{ gap: S.sm, alignItems: 'center' }}>
        <View style={styles.icon}>
          <Ionicons name={tpl.icon as IconName} size={26} color={C.bg} />
        </View>
        <T variant="h2" style={{ textAlign: 'center' }}>
          {bet.title}
        </T>
        <T style={{ color: C.muted, textAlign: 'center' }}>{ruleOf(bet)}</T>
        <T variant="small" style={{ color: C.gold, textAlign: 'center' }}>
          {bet.status === 'regle'
            ? 'Résultat donné'
            : open
              ? bet.closes_at
                ? `Pronos ouverts jusqu'au ${fmtDate(bet.closes_at, true)}`
                : 'Pronos ouverts'
              : 'Pronos fermés · résultat à venir'}
          {` · ${v.players} prono${v.players > 1 ? 's' : ''}`}
        </T>
      </Card>

      {/* Résultat */}
      {bet.status === 'regle' && bet.answer && (
        <>
          <SectionTitle>Bonne réponse</SectionTitle>
          <Card style={{ gap: S.sm }}>
            {bet.answer.map((a) => (
              <Pick key={a} name={label(a)} id={isPlayers ? a : null} state="ok" />
            ))}
          </Card>
        </>
      )}

      {/* Mon prono, définitif */}
      {mine ? (
        <>
          <SectionTitle>Ton prono</SectionTitle>
          <Card style={{ gap: S.sm }}>
            {mine.picks.map((p, i) => (
              <Pick
                key={p}
                name={label(p)}
                id={isPlayers ? p : null}
                pts={mine.pick_points?.[i] ?? pointsFor(bet, p, data.careers)}
                state={bet.status === 'regle' ? (right.has(label(p)) ? 'ok' : 'ko') : 'mine'}
              />
            ))}
            <Row style={{ justifyContent: 'space-between', marginTop: 4 }}>
              <T variant="small" style={{ color: C.faint }}>
                <Ionicons name="lock-closed" size={12} color={C.faint} /> Validé, il ne peut plus être changé
              </T>
              {v.points != null && <Text style={[styles.pts, { color: v.points ? C.green : C.faint }]}>+{v.points} pts</Text>}
            </Row>
          </Card>
        </>
      ) : open ? (
        <>
          <Row style={{ justifyContent: 'space-between' }}>
            <SectionTitle>{isPlayers ? (bet.pick_count > 1 ? 'Tes joueurs' : 'Ton joueur') : 'Ta réponse'}</SectionTitle>
            <T variant="small" style={{ color: picks.length === bet.pick_count ? C.gold : C.muted, fontWeight: '800' }}>
              {picks.length} / {bet.pick_count}
            </T>
          </Row>
          {!me.data?.profile ? (
            <Button title="Connecte-toi pour jouer" icon="person-circle-outline" onPress={() => router.push('/profil')} />
          ) : (
            <>
              <BetPicker
                players={isPlayers ? players.data : null}
                options={bet.options}
                value={picks}
                onChange={setPicks}
                max={bet.pick_count}
                pointsOf={(p) => pointsFor(bet, p, data.careers)}
              />
              {picks.length > 0 && (
                <T variant="small" style={{ color: C.gold, textAlign: 'center' }}>
                  Si tout est bon : +{picks.reduce((n, p) => n + pointsFor(bet, p, data.careers), 0)} pts
                </T>
              )}
              <Button
                title="Valider mon prono (définitif)"
                icon="lock-closed"
                onPress={validate}
                loading={busy}
                disabled={picks.length !== bet.pick_count}
              />
            </>
          )}
        </>
      ) : (
        bet.status !== 'regle' && <Empty icon="lock-closed-outline" title="Les pronos sont fermés" text="Tu n'as pas joué sur celui-ci." />
      )}

      {/* Président */}
      {admin && (
        <>
          <SectionTitle>Président</SectionTitle>
          <Card style={{ gap: S.md }}>
            {bet.status !== 'regle' && open && (
              <OddsBlock
                items={isPlayers ? players.data.map((p) => ({ ...p, face: true })) : (bet.options ?? []).map((o) => ({ id: o, name: o }))}
                base={bet.points}
                initial={bet.odds ?? {}}
                onSave={(odds) => run(() => setOdds(bet.id, odds))}
              />
            )}
            {bet.status !== 'regle' ? (
              <>
                {open && (
                  <Button
                    title="Fermer les pronos maintenant"
                    icon="lock-closed-outline"
                    variant="ghost"
                    onPress={() => run(() => closeBet(bet.id))}
                  />
                )}
                <T variant="label" style={{ color: C.gold }}>
                  Donner la bonne réponse
                </T>
                <T variant="small" style={{ color: C.muted }}>
                  {bet.pick_count > 1
                    ? `Choisis toutes les bonnes réponses (points par bonne réponse).`
                    : `Choisis la bonne réponse (+${bet.points} pts).`}
                </T>
                <BetPicker
                  players={isPlayers ? players.data : null}
                  options={bet.options}
                  value={answer}
                  onChange={setAnswer}
                  max={bet.pick_count > 1 ? null : 1}
                />
                <Button
                  title="Valider la réponse et donner les points"
                  icon="checkmark-done"
                  disabled={!answer.length}
                  onPress={() =>
                    confirm('Donner les points ?', 'Les pronos se ferment et chacun reçoit ses points.', () =>
                      run(() => settleBet(bet.id, answer)),
                    )
                  }
                />
              </>
            ) : (
              <Button
                title="Corriger la réponse"
                icon="create-outline"
                variant="ghost"
                onPress={() =>
                  confirm('Corriger la réponse ?', 'Les points sont retirés le temps de donner la bonne réponse.', () =>
                    run(() => reopenSettlement(bet.id)),
                  )
                }
              />
            )}
            <Button
              title="Supprimer ce prono"
              icon="trash-outline"
              variant="danger"
              onPress={() =>
                confirm('Supprimer ce prono ?', 'Les pronos des membres sont supprimés avec.', async () => {
                  await deleteBet(bet.id);
                  router.back();
                })
              }
            />
          </Card>
        </>
      )}
    </Screen>
  );
}

/** Président : régler les points de chaque joueur / choix d'un pari déjà en ligne. */
function OddsBlock({
  items,
  base,
  initial,
  onSave,
}: {
  items: OddsItem[];
  base: number;
  initial: Record<string, number>;
  onSave: (odds: Record<string, number>) => void;
}) {
  const [open, setOpen] = useState(false);
  const [odds, setOdds_] = useState(initial);
  if (!open) return <Button title="Régler les points par joueur" icon="options-outline" variant="ghost" onPress={() => setOpen(true)} />;
  return (
    <View style={{ gap: S.sm }}>
      <T variant="label" style={{ color: C.gold }}>
        Points par {items[0]?.face ? 'joueur' : 'choix'}
      </T>
      <OddsEditor items={items} base={base} value={odds} onChange={setOdds_} />
      <T variant="small" style={{ color: C.faint }}>
        Les pronos déjà validés gardent les points du moment où ils ont été faits.
      </T>
      <Button
        title="Enregistrer les points"
        icon="save-outline"
        onPress={() => {
          onSave(odds);
          setOpen(false);
        }}
      />
    </View>
  );
}

function Pick({ name, id, state, pts }: { name: string; id: string | null; state: 'ok' | 'ko' | 'mine'; pts?: number }) {
  return (
    <Row style={{ gap: S.md }}>
      {id ? <Face name={name} id={id} size={32} /> : <Ionicons name="shield-outline" size={24} color={C.gold} />}
      <T style={{ flex: 1, fontWeight: '700' }} numberOfLines={1}>
        {name}
      </T>
      {pts != null && <Text style={[styles.pickPts, state === 'ko' && { color: C.faint }]}>+{pts}</Text>}
      {state === 'ok' && <Ionicons name="checkmark-circle" size={22} color={C.green} />}
      {state === 'ko' && <Ionicons name="close-circle" size={22} color={C.live} />}
    </Row>
  );
}

const styles = StyleSheet.create({
  icon: { width: 52, height: 52, borderRadius: 16, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' },
  pts: { fontSize: 18, fontWeight: '900' },
  pickPts: { color: C.gold, fontWeight: '900', fontSize: 14, fontVariant: ['tabular-nums'] },
});

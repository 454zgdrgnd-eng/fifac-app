import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, Share, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button, Card, Chips, DemoBanner, Empty, Loading, Pill, Row, Screen, SectionTitle, T } from '@/components/ui';
import { MANAGER } from '@/config';
import { C, R, S } from '@/constants/theme';
import { confirm, toast } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { fmtFiveDate } from '@/lib/fives';
import { MemberName } from '@/components/member-name';
import {
  budgetLeft,
  closeMercato,
  deleteLeague,
  freeSign,
  getLeague,
  leaveLeague,
  releasePlayer,
  roundsFor,
  saveLineup,
  setBid,
  SLOTS,
  type LeagueBundle,
  type PoolPlayer,
} from '@/lib/manager';

type Tab = 'classement' | 'journees' | 'equipe' | 'mercato' | 'managers';

const POS: Record<string, string> = { Gardien: 'GB', Défenseur: 'DEF', Milieu: 'MIL', Attaquant: 'ATT' };

export default function LeagueScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: b, loading, reload, refresh, refreshing } = useLoad(() => getLeague(id), [id]);
  const [tab, setTab] = useState<Tab | null>(null);
  if (loading && !b) return <Loading />;
  if (!b) return <Empty title="Ligue introuvable" />;

  const mercato = b.league.status === 'mercato';
  const current: Tab = tab ?? (mercato ? 'mercato' : 'classement');
  const run = async (fn: () => Promise<void>) => {
    try {
      await fn();
      reload();
    } catch (e) {
      toast('Oups', e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <Stack.Screen options={{ title: b.league.name }} />
      <DemoBanner />
      <Chips<Tab>
        value={current}
        onChange={setTab}
        options={
          mercato
            ? [
                { value: 'mercato', label: '💰 Mercato' },
                { value: 'managers', label: `Managers (${b.members.length})` },
              ]
            : [
                { value: 'classement', label: 'Classement' },
                { value: 'journees', label: 'Journées' },
                { value: 'equipe', label: 'Mon équipe' },
              ]
        }
      />
      {current === 'mercato' && <Mercato b={b} run={run} />}
      {current === 'managers' && <Managers b={b} run={run} />}
      {current === 'classement' && <Standings b={b} />}
      {current === 'journees' && <Journees b={b} />}
      {current === 'equipe' && <MyTeam b={b} run={run} />}
    </Screen>
  );
}

type Run = (fn: () => Promise<void>) => Promise<void>;

/* ---------------- Mercato ---------------- */

function Mercato({ b, run }: { b: LeagueBundle; run: Run }) {
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [q, setQ] = useState('');
  const bidOf = (pid: string) => edits[pid] ?? String(b.myBids.find((x) => x.player_id === pid)?.amount ?? '');
  const total = b.pool.reduce((a, p) => a + (parseInt(bidOf(p.id), 10) || 0), 0);
  const nBids = b.pool.filter((p) => (parseInt(bidOf(p.id), 10) || 0) > 0).length;
  const over = total > b.league.budget;
  const n = q.trim().toLowerCase();
  const list = b.pool.filter((p) => !n || p.pseudo.toLowerCase().includes(n));

  const saveAll = () =>
    run(async () => {
      if (over) throw new Error(`Tes offres dépassent ton budget de ${b.league.budget} pièces.`);
      await Promise.all(Object.entries(edits).map(([pid, v]) => setBid(b.league.id, pid, parseInt(v, 10) || 0)));
      setEdits({});
      toast('Offres enregistrées 💰', 'Elles restent secrètes jusqu’à la fin du mercato.');
    });

  return (
    <>
      <Card gold style={{ gap: S.sm }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <T variant="label" style={{ color: C.gold }}>
            Mes offres secrètes
          </T>
          <T style={{ color: over ? C.live : C.gold, fontWeight: '900' }}>
            {total} / {b.league.budget}
          </T>
        </Row>
        <T variant="small" style={{ color: C.muted }}>
          {nBids} joueur{nBids > 1 ? 's' : ''} visé{nBids > 1 ? 's' : ''}. Vise plus que {MANAGER.squadMin} : si un autre manager offre
          plus, tu perds le joueur. Effectif max : {MANAGER.squadMax}. Prends au moins un gardien !
        </T>
        <Button title="Enregistrer mes offres" icon="cash-outline" onPress={saveAll} disabled={!Object.keys(edits).length || over} />
      </Card>
      <TextInput value={q} onChangeText={setQ} placeholder="Chercher un joueur" placeholderTextColor={C.faint} style={styles.search} />
      <Card style={{ gap: S.sm }}>
        {list.map((p) => (
          <Row key={p.id} style={{ justifyContent: 'space-between', minHeight: 44 }}>
            <PlayerLabel p={p} />
            <TextInput
              value={bidOf(p.id)}
              onChangeText={(v) => setEdits((e) => ({ ...e, [p.id]: v.replace(/\D/g, '') }))}
              keyboardType="number-pad"
              placeholder="0"
              placeholderTextColor={C.faint}
              style={[styles.bid, (parseInt(bidOf(p.id), 10) || 0) > 0 && { borderColor: C.gold, color: C.gold }]}
              maxLength={3}
            />
          </Row>
        ))}
      </Card>
    </>
  );
}

function Managers({ b, run }: { b: LeagueBundle; run: Run }) {
  return (
    <>
      <Card gold style={{ gap: S.md }}>
        <T variant="label" style={{ color: C.gold }}>
          Code d&apos;invitation
        </T>
        <Text style={styles.code}>{b.league.code}</Text>
        <Button
          title="Partager le code"
          icon="share-outline"
          variant="ghost"
          onPress={() =>
            Share.share({ message: `Rejoins ma ligue FIFAC Manager « ${b.league.name} » avec le code ${b.league.code} 🔥` }).catch(() => {})
          }
        />
      </Card>
      <Card style={{ gap: S.sm }}>
        {b.members.map((m) => (
          <Row key={m.id} style={{ justifyContent: 'space-between' }}>
            <View>
              <T style={{ fontWeight: '800' }}>{m.team_name}</T>
              <T variant="small" style={{ color: C.muted }}>
                {m.pseudo}
                {m.user_id === b.league.created_by ? ' · créateur' : ''}
              </T>
            </View>
          </Row>
        ))}
      </Card>
      {b.isCreator && (
        <Button
          title="Clôturer le mercato et lancer la ligue"
          icon="flag"
          disabled={b.members.length < MANAGER.minManagers}
          onPress={() =>
            confirm('Clôturer le mercato ?', 'Les offres seront dévoilées et chaque joueur ira au plus offrant.', () =>
              run(() => closeMercato(b)),
            )
          }
        />
      )}
      {b.members.length < MANAGER.minManagers && (
        <T variant="small" style={{ color: C.muted }}>
          Il faut au moins {MANAGER.minManagers} managers pour lancer la ligue ({b.members.length} pour l&apos;instant).
        </T>
      )}
      {b.members.length >= 2 && (
        <T variant="small" style={{ color: C.muted }}>
          Avec {b.members.length} managers : {roundsFor(b.members.length)} journées (tout le monde s&apos;affronte à l&apos;aller puis au
          retour, une journée par five noté).
        </T>
      )}
      {/* Pendant le mercato seulement : une ligue lancée ne peut plus être supprimée ni quittée */}
      {b.isCreator ? (
        <Button
          title="Supprimer la ligue"
          icon="trash-outline"
          variant="danger"
          onPress={() =>
            confirm('Supprimer la ligue ?', 'Les équipes et les offres de tous les managers seront effacées.', async () => {
              await run(() => deleteLeague(b));
              router.back();
            })
          }
        />
      ) : (
        !!b.mine && (
          <Button
            title="Quitter la ligue"
            icon="exit-outline"
            variant="ghost"
            onPress={() =>
              confirm('Quitter la ligue ?', 'Tes offres seront retirées.', async () => {
                await run(() => leaveLeague(b));
                router.back();
              })
            }
          />
        )
      )}
    </>
  );
}

/** Avancement de la saison : journée en cours, phase, fin estimée ; champion une fois terminée. */
function SeasonBanner({ b }: { b: LeagueBundle }) {
  if (b.champion) {
    return (
      <Card gold style={{ alignItems: 'center', gap: S.xs }}>
        <Ionicons name="trophy" size={40} color={C.gold} />
        <T variant="label" style={{ color: C.gold }}>
          Saison terminée · Champion
        </T>
        <T variant="h2" style={{ textAlign: 'center' }}>
          {b.champion.member.team_name}
        </T>
        <T style={{ color: C.muted }}>
          {b.champion.member.pseudo} · {b.champion.points} pts
        </T>
      </Card>
    );
  }
  if (!b.totalRounds) return null;
  const done = b.journees.length;
  const half = b.totalRounds / 2;
  const left = b.totalRounds - done;
  // À partir du dernier five joué (ou du lancement), une journée par semaine
  const from = b.journees.length ? b.journees[b.journees.length - 1].five.date : b.league.started_at;
  const end = from
    ? new Date(new Date(from).getTime() + left * 7 * 86_400_000).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })
    : null;
  return (
    <Card style={{ gap: 4 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T style={{ fontWeight: '800' }}>
          Journée {Math.min(done + 1, b.totalRounds)} / {b.totalRounds}
        </T>
        <Pill label={done < half ? 'Phase aller' : 'Phase retour'} color={C.gold} />
      </Row>
      <View style={styles.progress}>
        <View style={[styles.progressFill, { width: `${(done / b.totalRounds) * 100}%` }]} />
      </View>
      {!!end && (
        <T variant="small" style={{ color: C.muted }}>
          Fin estimée vers le {end} (avec un five noté par semaine)
        </T>
      )}
    </Card>
  );
}

/* ---------------- Saison ---------------- */

function Standings({ b }: { b: LeagueBundle }) {
  if (!b.journees.length)
    return (
      <>
        <SeasonBanner b={b} />
        <Empty icon="trophy-outline" title="Première journée à venir" text="Le classement démarre après le prochain five noté." />
      </>
    );
  return (
    <>
      <SeasonBanner b={b} />
      <Card style={{ paddingHorizontal: S.md }}>
        <Row style={styles.headRow}>
          <Text style={[styles.h, { flex: 1 }]}>Équipe</Text>
          {['J', 'G', 'N', 'P', 'Diff', 'Pts'].map((h) => (
            <Text key={h} style={[styles.h, styles.cell]}>
              {h}
            </Text>
          ))}
        </Row>
        {b.standings.map((r, i) => (
          <Row key={r.member.id} style={{ paddingVertical: 6 }}>
            <Row style={{ flex: 1 }}>
              <Text style={[styles.rank, i === 0 && { color: C.gold }]}>{i + 1}</Text>
              <View style={{ flex: 1 }}>
                <T numberOfLines={1} style={{ fontWeight: r.member.user_id === b.me ? '900' : '600' }}>
                  {r.member.team_name}
                </T>
                <MemberName userId={r.member.user_id} name={r.member.pseudo} style={{ color: C.faint, fontSize: 13 }} numberOfLines={1} />
              </View>
            </Row>
            {[r.played, r.won, r.drawn, r.lost, r.gf - r.ga].map((v, j) => (
              <Text key={j} style={[styles.v, styles.cell]}>
                {j === 4 && v > 0 ? `+${v}` : v}
              </Text>
            ))}
            <Text style={[styles.v, styles.cell, { color: C.gold, fontWeight: '900' }]}>{r.points}</Text>
          </Row>
        ))}
      </Card>
    </>
  );
}

function Journees({ b }: { b: LeagueBundle }) {
  const [j, setJ] = useState<number | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  if (!b.journees.length)
    return <Empty icon="calendar-outline" title="Pas encore de journée" text="Une journée = un five noté par les organisateurs." />;
  const cur = b.journees[j ?? b.journees.length - 1];
  const team = (u: string | null) => b.members.find((m) => m.user_id === u)?.team_name ?? 'Exempt';
  const pseudo = (pid: string) => b.pool.find((p) => p.id === pid)?.pseudo ?? '—';
  const note = (pid: string) => b.ratings.find((r) => r.five_id === cur.five.id && r.user_id === pid)?.rating;

  return (
    <>
      <Chips<string>
        value={String(cur.index)}
        onChange={(v) => {
          setJ(Number(v));
          setOpen(null);
        }}
        options={b.journees.map((x) => ({ value: String(x.index), label: `J${x.index + 1}` }))}
      />
      <T style={{ color: C.muted }}>
        Phase {cur.leg} · <Text style={{ textTransform: 'capitalize' }}>{fmtFiveDate(cur.five.date)}</Text>
      </T>
      {cur.fixtures.map((f, i) => (
        <Card key={i} onPress={() => setOpen(open === i ? null : i)} style={{ gap: S.sm }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T style={{ flex: 1, fontWeight: f.homeGoals > f.awayGoals ? '900' : '600' }} numberOfLines={1}>
              {team(f.home)}
            </T>
            <Text style={styles.score}>{f.away ? `${f.homeGoals} - ${f.awayGoals}` : '—'}</Text>
            <T style={{ flex: 1, textAlign: 'right', fontWeight: f.awayGoals > f.homeGoals ? '900' : '600' }} numberOfLines={1}>
              {team(f.away)}
            </T>
          </Row>
          <Row style={{ justifyContent: 'space-between' }}>
            <T variant="small" style={{ color: C.muted }}>
              {f.homeTotal.toFixed(1)} pts de notes
            </T>
            {f.away && (
              <T variant="small" style={{ color: C.muted }}>
                {f.awayTotal.toFixed(1)} pts de notes
              </T>
            )}
          </Row>
          {open === i && (
            <Row style={{ alignItems: 'flex-start', gap: S.lg, marginTop: S.sm }}>
              {[f.home, f.away].map((u, k) =>
                u ? (
                  <View key={k} style={{ flex: 1, gap: 4 }}>
                    {cur.lineups[u].map((pid, s) => (
                      <Row key={s} style={{ justifyContent: 'space-between' }}>
                        <T variant="small" numberOfLines={1} style={{ flex: 1 }}>
                          <Text style={{ color: C.faint }}>{SLOTS[s]} </Text>
                          {pseudo(pid)}
                        </T>
                        <T variant="small" style={{ color: note(pid) == null ? C.live : C.gold, fontWeight: '800' }}>
                          {note(pid)?.toFixed(1) ?? 'abs'}
                        </T>
                      </Row>
                    ))}
                  </View>
                ) : (
                  <View key={k} style={{ flex: 1 }} />
                ),
              )}
            </Row>
          )}
        </Card>
      ))}
      <T variant="small" style={{ color: C.faint }}>
        Touche un duel pour voir les compos et les notes. Score : 20 pts de notes = 0 but, puis 1 but tous les 4 pts.
      </T>
    </>
  );
}

function MyTeam({ b, run }: { b: LeagueBundle; run: Run }) {
  const [slots, setSlots] = useState<string[] | null>(null);
  const [picking, setPicking] = useState<number | null>(null);
  const [recruit, setRecruit] = useState(false);
  if (!b.mine || !b.me) return <Empty title="Tu ne fais pas partie de cette ligue" />;

  const squad = b.squads.filter((s) => s.user_id === b.me);
  const player = (pid: string) => b.pool.find((p) => p.id === pid);
  const lineup = slots ?? b.myLineup ?? ['', '', '', '', ''];
  const free = b.pool.filter((p) => !b.squads.some((s) => s.player_id === p.id));
  const coming = (pid: string) => b.nextSignups.includes(pid);
  const options = (slot: number) =>
    squad.map((s) => player(s.player_id)!).filter((p) => p && (slot === 0 ? p.position === 'Gardien' : p.position !== 'Gardien'));

  return (
    <>
      {b.nextFive ? (
        <Card gold style={{ gap: S.md }}>
          <T variant="label" style={{ color: C.gold }}>
            Ma compo pour le five
          </T>
          <T style={{ color: C.muted, textTransform: 'capitalize', marginTop: -S.sm }}>{fmtFiveDate(b.nextFive.date)}</T>
          {SLOTS.map((label, i) => {
            const p = lineup[i] ? player(lineup[i]) : null;
            return (
              <View key={i} style={{ gap: 6 }}>
                <Pressable onPress={() => setPicking(picking === i ? null : i)} style={styles.slot}>
                  <Text style={styles.slotPos}>{label}</Text>
                  <T style={{ flex: 1, fontWeight: '700', color: p ? C.text : C.faint }}>{p?.pseudo ?? 'Choisir un joueur'}</T>
                  {p && coming(p.id) && <Pill label="inscrit" color={C.green} />}
                  {p && !coming(p.id) && <Pill label="pas inscrit" color={C.faint} />}
                </Pressable>
                {picking === i && (
                  <View style={{ gap: 4 }}>
                    {options(i)
                      .filter((o) => !lineup.includes(o.id) || lineup[i] === o.id)
                      .map((o) => (
                        <Pressable
                          key={o.id}
                          onPress={() => {
                            const next = [...lineup];
                            next[i] = o.id;
                            setSlots(next);
                            setPicking(null);
                          }}
                          style={styles.option}>
                          <PlayerLabel p={o} coming={coming(o.id)} />
                        </Pressable>
                      ))}
                    {!options(i).length && (
                      <T variant="small" style={{ color: C.muted }}>
                        {i === 0 ? 'Aucun gardien dans ton effectif : recrute-en un ci-dessous.' : 'Aucun joueur de champ disponible.'}
                      </T>
                    )}
                  </View>
                )}
              </View>
            );
          })}
          <Button
            title="Valider ma compo"
            icon="checkmark"
            disabled={!slots || slots.some((x) => !x)}
            onPress={() =>
              run(async () => {
                await saveLineup(b, lineup);
                setSlots(null);
                toast('Compo validée ⚽');
              })
            }
          />
          <T variant="small" style={{ color: C.muted }}>
            Un joueur absent au five aura 0. Sans compo validée, ta dernière compo est reprise.
          </T>
        </Card>
      ) : (
        <Card>
          <T style={{ color: C.muted }}>Pas de five programmé pour l&apos;instant. Ta compo s&apos;ouvrira au prochain five.</T>
        </Card>
      )}

      <SectionTitle>
        Mon effectif · {squad.length}/{MANAGER.squadMax} · {budgetLeft(b, b.me)} pièces
      </SectionTitle>
      <Card style={{ gap: S.sm }}>
        {squad.map((s) => {
          const p = player(s.player_id);
          return p ? (
            <Row key={s.id} style={{ justifyContent: 'space-between' }}>
              <PlayerLabel p={p} />
              <T variant="small" style={{ color: C.muted, marginRight: S.md }}>
                {s.price} 💰
              </T>
              <Pressable
                hitSlop={8}
                onPress={() =>
                  confirm(`Libérer ${p.pseudo} ?`, 'Il redevient libre. Tu ne récupères pas ta mise.', () => run(() => releasePlayer(s.id)))
                }>
                <Ionicons name="close-circle-outline" size={20} color={C.live} />
              </Pressable>
            </Row>
          ) : null;
        })}
      </Card>
      {squad.length < MANAGER.squadMax && (
        <Button
          title={recruit ? 'Fermer' : `Recruter un joueur libre (${MANAGER.freeSigningPrice} pièce)`}
          icon="person-add-outline"
          variant="ghost"
          onPress={() => setRecruit(!recruit)}
        />
      )}
      {recruit && (
        <Card style={{ gap: S.sm }}>
          {free.slice(0, 30).map((p) => (
            <Pressable key={p.id} onPress={() => run(() => freeSign(b, p.id))} style={styles.option}>
              <PlayerLabel p={p} coming={coming(p.id)} />
            </Pressable>
          ))}
        </Card>
      )}
    </>
  );
}

function PlayerLabel({ p, coming }: { p: PoolPlayer; coming?: boolean }) {
  return (
    <Row style={{ flex: 1 }}>
      <Text style={styles.pos}>{p.position ? POS[p.position] : '—'}</Text>
      <View style={{ flex: 1 }}>
        <T style={{ fontWeight: '700' }} numberOfLines={1}>
          {p.pseudo}
        </T>
        <T variant="small" style={{ color: C.muted }}>
          {p.avg != null ? `moy. ${p.avg.toFixed(1)} · ${p.games} five${p.games > 1 ? 's' : ''}` : 'pas encore noté'}
          {coming ? ' · inscrit au five' : ''}
        </T>
      </View>
    </Row>
  );
}

const styles = StyleSheet.create({
  progress: { height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.08)', overflow: 'hidden', marginVertical: 4 },
  progressFill: { height: '100%', backgroundColor: C.gold, borderRadius: 3 },
  search: {
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: R.sm,
    color: C.text,
    paddingHorizontal: S.md,
    paddingVertical: 10,
    fontSize: 16,
  },
  bid: {
    width: 64,
    height: 40,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: R.sm,
    backgroundColor: C.cardAlt,
    color: C.text,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '800',
  },
  code: { color: C.text, fontSize: 34, fontWeight: '900', letterSpacing: 6, textAlign: 'center' },
  headRow: { borderBottomWidth: 1, borderBottomColor: C.border, paddingBottom: 6 },
  h: { color: C.faint, fontSize: 11, fontWeight: '700' },
  cell: { width: 28, textAlign: 'center' },
  v: { color: C.text, fontSize: 14, fontVariant: ['tabular-nums'] },
  rank: { color: C.muted, width: 20, fontWeight: '800' },
  score: { color: C.gold, fontSize: 22, fontWeight: '900', paddingHorizontal: S.md, fontVariant: ['tabular-nums'] },
  slot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: S.sm,
    backgroundColor: C.cardAlt,
    borderRadius: R.sm,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: S.md,
    minHeight: 48,
  },
  slotPos: { color: C.gold, fontWeight: '900', width: 36, fontSize: 12 },
  option: { paddingVertical: 8, paddingHorizontal: S.md, borderRadius: R.sm, backgroundColor: C.goldSoft },
  pos: { color: C.gold, fontWeight: '900', width: 34, fontSize: 11 },
});

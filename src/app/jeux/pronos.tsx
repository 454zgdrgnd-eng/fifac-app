import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Face } from '@/components/face';
import {
  BlockTitle,
  Button,
  Card,
  DemoBanner,
  Empty,
  Loading,
  Pill,
  Row,
  Screen,
  Segmented,
  SectionTitle,
  T,
  TeamDot,
  type IconName,
} from '@/components/ui';
import { PRONO_POINTS } from '@/config';
import { C, R, S } from '@/constants/theme';
import { confirm, toast } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { fmtDate, getMe } from '@/lib/api';
import { groupBets, labelOf, type BetView } from '@/lib/bets';
import { getPronos, savePrediction, type PronoMatch } from '@/lib/pronos';
import { MemberName } from '@/components/member-name';

type Tab = 'a_venir' | 'resultats' | 'classement';

export default function Pronos() {
  const { data, loading, reload, refresh, refreshing } = useLoad(getPronos);
  const me = useLoad(getMe);
  const [tab, setTab] = useState<Tab>('a_venir');
  if (loading && !data) return <Loading />;
  if (!data) return null;

  const tName = (id: string) => data.tNames[id] ?? null;
  const openBets = data.bets.filter((b) => b.open);
  const oldBets = data.bets.filter((b) => !b.open);
  const toPlay = openBets.filter((b) => !b.mine).length + data.upcoming.filter((m) => !m.mine).length;
  const label = (b: BetView, p: string) => labelOf(data.careers, b.bet, p);
  // Les rubriques n'apparaissent que si le président y a mis un pari ouvert
  const fName = (id: string) => data.fNames[id] ?? null;
  const groups = groupBets(openBets, tName, fName);
  const oldGroups = groupBets(oldBets, tName, fName);
  const myRank = data.me ? data.ranking.findIndex((r) => r.userId === data.me) + 1 : 0;
  const myRow = myRank ? data.ranking[myRank - 1] : null;

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <DemoBanner />
      {tab === 'a_venir' && <HowItWorks />}
      {!!data.me && (
        <Row style={{ gap: S.sm }}>
          <Stat n={myRow?.points ?? 0} label="mes points" />
          <Stat n={myRank ? `${myRank}e` : '–'} label={`sur ${data.ranking.length}`} onPress={() => setTab('classement')} />
          <Stat n={toPlay} label="à jouer" gold={toPlay > 0} onPress={() => setTab('a_venir')} />
        </Row>
      )}
      <Segmented<Tab>
        value={tab}
        onChange={setTab}
        options={[
          { value: 'a_venir', label: 'À jouer' },
          { value: 'resultats', label: 'Mes résultats' },
          { value: 'classement', label: 'Classement' },
        ]}
      />
      {!data.me && <Button title="Connecte-toi pour jouer" icon="person-circle-outline" onPress={() => router.push('/profil')} />}

      {tab === 'a_venir' && (
        <>
          {!!groups.length && (
            <BlockTitle
              icon="star"
              title="Pronos spéciaux"
              sub="Buteur, équipe de la semaine… les points sont indiqués à côté de chaque choix"
            />
          )}
          {groups.map(({ group, items }) => {
            const todo = items.filter((b) => !b.mine);
            const done = items.length - todo.length;
            // « Jouer les 3 pronos » : on les enchaîne, sans repasser par la liste
            const play = () =>
              router.push({
                pathname: '/jeux/pari/[id]',
                params: {
                  id: todo[0].bet.id,
                  next: todo
                    .slice(1)
                    .map((b) => b.bet.id)
                    .join(','),
                  step: '1',
                  total: String(todo.length),
                },
              });
            const maxPts = (b: BetView) => b.bet.points * Math.max(1, b.bet.pick_count);
            return (
              <Card key={group.key} gold={todo.length > 0} style={{ gap: S.md }}>
                <Row style={{ gap: S.md }}>
                  <View style={styles.betIcon}>
                    <Ionicons name={group.icon as IconName} size={20} color={C.bg} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <T style={{ fontWeight: '900' }} numberOfLines={2}>
                      {group.title.replace(/^Pronos · /, '')}
                    </T>
                    <T variant="small" style={{ color: todo.length ? C.gold : C.green, fontWeight: '700' }}>
                      {todo.length ? `${done}/${items.length} joués` : 'Tout est joué ✓'}
                    </T>
                  </View>
                </Row>
                <View style={styles.bar}>
                  <View style={[styles.barFill, { width: `${(done / items.length) * 100}%` }]} />
                </View>
                {/* Chaque question : touche pour jouer (ou revoir ton prono) */}
                <View>
                  {items.map((b, i) => (
                    <Pressable
                      key={b.bet.id}
                      onPress={() => router.push({ pathname: '/jeux/pari/[id]', params: { id: b.bet.id } })}
                      style={({ pressed }) => [styles.q, i > 0 && styles.qLine, pressed && { opacity: 0.6 }]}>
                      <Ionicons name={b.mine ? 'checkmark-circle' : 'ellipse-outline'} size={20} color={b.mine ? C.green : C.gold} />
                      <T style={{ flex: 1, fontWeight: b.mine ? '600' : '800', color: b.mine ? C.muted : C.text }} numberOfLines={2}>
                        {b.bet.title}
                      </T>
                      <Text style={styles.qPts}>{b.mine ? 'Joué' : `+${maxPts(b)}`}</Text>
                      <Ionicons name="chevron-forward" size={16} color={C.faint} />
                    </Pressable>
                  ))}
                </View>
                {!!todo.length && (
                  <Button title={todo.length > 1 ? `Jouer les ${todo.length} pronos` : 'Jouer ce prono'} icon="play" onPress={play} />
                )}
                {!!items[0]?.bet.closes_at && (
                  <T variant="small" style={{ color: C.muted, textAlign: 'center' }}>
                    Ferme le {fmtDate(items[0].bet.closes_at, true)}
                  </T>
                )}
              </Card>
            );
          })}
          {!!data.upcoming.length && (
            <>
              <BlockTitle
                icon="football"
                title="Scores des matchs"
                sub={`Score exact : +${PRONO_POINTS.exact} pts · bon vainqueur (ou nul) : +${PRONO_POINTS.outcome} pt`}
              />
              {/* Une liste par compétition */}
              {[...new Set(data.upcoming.map((m) => m.tournament))].map((tn) => {
                const ms = data.upcoming.filter((m) => m.tournament === tn);
                const left = ms.filter((m) => !m.mine).length;
                return (
                  <View key={tn} style={{ gap: S.md }}>
                    <Row style={{ justifyContent: 'space-between' }}>
                      <T variant="label">{tn}</T>
                      <T variant="small" style={{ color: left ? C.gold : C.green, fontWeight: '800' }}>
                        {left ? `${ms.length - left}/${ms.length} joués` : 'Tout est joué ✓'}
                      </T>
                    </Row>
                    {ms.map((m) => (
                      <PronoCard key={m.match.id} m={m} onSaved={reload} canPlay={!!data.me} />
                    ))}
                  </View>
                );
              })}
            </>
          )}
          {!groups.length && !data.upcoming.length && (
            <Empty icon="football-outline" title="Rien à jouer pour l'instant" text="Les prochains pronos de la FIFAC apparaîtront ici." />
          )}
        </>
      )}

      {tab === 'resultats' && (
        <>
          {oldGroups.map(({ group, items }) => (
            <View key={group.key} style={{ gap: S.sm }}>
              <SectionTitle>{group.title}</SectionTitle>
              {items.map((b) => (
                <Card
                  key={b.bet.id}
                  chevron
                  onPress={() => router.push({ pathname: '/jeux/pari/[id]', params: { id: b.bet.id } })}
                  style={{ gap: S.sm }}>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <T style={{ fontWeight: '800', flex: 1 }} numberOfLines={2}>
                      {b.bet.title}
                    </T>
                    {b.points != null ? (
                      <Text style={[styles.pts, { color: b.points ? C.green : C.faint }]}>+{b.points}</Text>
                    ) : b.bet.status === 'regle' ? (
                      <T variant="small" style={{ color: C.faint }}>
                        Pas joué
                      </T>
                    ) : (
                      <T variant="small" style={{ color: C.gold }}>
                        Résultat à venir
                      </T>
                    )}
                  </Row>
                  {b.mine ? (
                    <T variant="small" style={{ color: C.muted }} numberOfLines={2}>
                      Mon prono : {b.mine.picks.map((p) => label(b, p)).join(', ')}
                    </T>
                  ) : (
                    <T variant="small" style={{ color: C.faint }}>
                      Tu n&apos;as pas joué sur celui-ci.
                    </T>
                  )}
                  {b.bet.status === 'regle' && !!b.bet.answer?.length && (
                    <T variant="small" style={{ color: C.gold }} numberOfLines={2}>
                      Réponse : {b.bet.answer.map((p) => label(b, p)).join(', ')}
                    </T>
                  )}
                </Card>
              ))}
            </View>
          ))}
          {!!data.past.length && <SectionTitle>Mes pronos de matchs</SectionTitle>}
          {data.past.map((m) => (
            <Card key={m.match.id} style={{ gap: S.sm }}>
              <T variant="small" style={{ color: C.muted }}>
                {m.tournament} · {m.match.stage}
              </T>
              <Row style={{ justifyContent: 'space-between' }}>
                <T style={{ flex: 1, fontWeight: '700' }}>
                  {m.home?.name} {m.match.home_score} - {m.match.away_score} {m.away?.name}
                </T>
                <Text style={[styles.pts, { color: m.points ? C.green : C.faint }]}>{m.points == null ? '…' : `+${m.points}`}</Text>
              </Row>
              <T variant="small" style={{ color: C.muted }}>
                Mon prono : {m.mine!.home} - {m.mine!.away}
                {m.points === PRONO_POINTS.exact ? ' · score exact 🎯' : m.points ? ' · bon résultat' : ''}
              </T>
            </Card>
          ))}
          {!oldBets.length && !data.past.length && (
            <Empty
              icon="time-outline"
              title="Pas encore d'ancien prono"
              text="Les pronos fermés et ce qu'ils t'ont rapporté apparaîtront ici."
            />
          )}
        </>
      )}

      {tab === 'classement' && (
        <Card style={{ gap: S.md }}>
          {data.ranking.map((r, i) => (
            <Row key={r.userId} style={[{ justifyContent: 'space-between' }, r.userId === data.me && styles.meRow]}>
              <Row style={{ flex: 1 }}>
                <Text style={[styles.rank, i === 0 && r.points > 0 && { color: C.gold }]}>{i + 1}</Text>
                <Face name={r.name} id={r.userId} size={36} />
                <View style={{ flex: 1 }}>
                  <MemberName
                    userId={r.userId}
                    name={r.name}
                    nick={r.pseudo}
                    style={{ color: C.text, fontSize: 15, fontWeight: r.userId === data.me ? '900' : '700' }}
                    nickStyle={styles.nick}
                    numberOfLines={1}
                  />
                  <T variant="small" style={{ color: C.muted }}>
                    {r.played ? `${r.played} joué${r.played > 1 ? 's' : ''}` : 'Pas encore joué'}
                    {r.exact ? ` · ${r.exact} score${r.exact > 1 ? 's' : ''} exact${r.exact > 1 ? 's' : ''}` : ''}
                    {r.won ? ` · ${r.won} prono${r.won > 1 ? 's' : ''} gagné${r.won > 1 ? 's' : ''}` : ''}
                  </T>
                </View>
              </Row>
              <Text style={[styles.pts, { color: C.gold }]}>{r.points}</Text>
            </Row>
          ))}
          {!data.ranking.length && <T style={{ color: C.muted }}>Pas encore de membre.</T>}
        </Card>
      )}
      {me.data?.isStaff && (
        <Button title="Gérer les pronos (admins)" icon="settings-outline" variant="ghost" onPress={() => router.push('/admin/paris')} />
      )}
    </Screen>
  );
}

const HOW_KEY = 'fifac.pronos.explique';

/** « Comment ça marche ? » : ouvert la première fois, puis replié (on peut toujours le rouvrir). */
function HowItWorks() {
  const [open, setOpen] = useState<boolean | null>(null);
  useEffect(() => {
    AsyncStorage.getItem(HOW_KEY)
      .then((v) => setOpen(v !== '1'))
      .catch(() => setOpen(true));
  }, []);
  if (open === null) return null;
  const toggle = () => {
    setOpen(!open);
    if (open) AsyncStorage.setItem(HOW_KEY, '1').catch(() => {});
  };
  return (
    <Card style={styles.how}>
      <Pressable onPress={toggle} accessibilityRole="button" hitSlop={6}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Row style={{ gap: S.sm }}>
            <Ionicons name="help-circle" size={20} color={C.gold} />
            <T style={{ fontWeight: '800' }}>Comment ça marche ?</T>
          </Row>
          <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={C.muted} />
        </Row>
      </Pressable>
      {open && (
        <>
          {[
            ['Choisis ton prono', 'Le score d’un match, ou un prono spécial (le buteur, l’équipe de la semaine…).'],
            ['Valide-le avant le match', 'Une fois validé, il ne peut plus être changé. Pas de regret !'],
            [
              'Gagne des points',
              `Score exact : +${PRONO_POINTS.exact} pts · bon vainqueur ou nul : +${PRONO_POINTS.outcome} pt. Pronos spéciaux : les points sont écrits à côté de chaque choix.`,
            ],
            ['Grimpe au classement', 'Les points s’additionnent toute la saison. C’est gratuit, rien ne s’achète.'],
          ].map(([t, d], i) => (
            <View key={t} style={styles.howStep}>
              <View style={styles.howNum}>
                <Text style={styles.howNumText}>{i + 1}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <T style={{ fontWeight: '800' }}>{t}</T>
                <T variant="small" style={{ color: C.muted }}>
                  {d}
                </T>
              </View>
            </View>
          ))}
          <Button title="J'ai compris" variant="ghost" onPress={toggle} />
        </>
      )}
    </Card>
  );
}

/** Case chiffrée du résumé (mes points, ma place, à jouer). */
function Stat({ n, label, onPress, gold }: { n: number | string; label: string; onPress?: () => void; gold?: boolean }) {
  return (
    <Pressable
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [
        {
          flex: 1,
          backgroundColor: C.card,
          borderRadius: R.md,
          borderWidth: 1,
          borderColor: gold ? C.gold : C.border,
          paddingVertical: S.md,
          alignItems: 'center',
        },
        pressed && { opacity: 0.7 },
      ]}>
      <Text style={{ color: gold ? C.gold : C.text, fontSize: 22, fontWeight: '900' }}>{n}</Text>
      <Text style={{ color: C.muted, fontSize: 12, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
}

/** − 2 + : gros boutons, faciles à toucher. */
function Stepper({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <View style={{ alignItems: 'center', gap: 6 }}>
      <Pressable accessibilityLabel="Plus un but" hitSlop={6} onPress={() => onChange(Math.min(20, value + 1))} style={styles.step}>
        <Ionicons name="add" size={22} color={C.gold} />
      </Pressable>
      <Text style={styles.num}>{value}</Text>
      <Pressable accessibilityLabel="Moins un but" hitSlop={6} onPress={() => onChange(Math.max(0, value - 1))} style={styles.step}>
        <Ionicons name="remove" size={22} color={C.gold} />
      </Pressable>
    </View>
  );
}

function PronoCard({ m, onSaved, canPlay }: { m: PronoMatch; onSaved: () => void; canPlay: boolean }) {
  const [h, setH] = useState(m.mine?.home ?? 0);
  const [a, setA] = useState(m.mine?.away ?? 0);
  const [busy, setBusy] = useState(false);
  const locked = !!m.mine;

  const save = () =>
    confirm(
      'Valider ton prono ?',
      `${m.home?.name ?? ''} ${h} - ${a} ${m.away?.name ?? ''}\nUne fois validé, tu ne pourras plus le changer.`,
      async () => {
        setBusy(true);
        try {
          await savePrediction(m.match, h, a);
          onSaved();
        } catch (e) {
          toast('Oups', e instanceof Error ? e.message : String(e));
        } finally {
          setBusy(false);
        }
      },
    );

  return (
    <Card gold={!locked} style={{ gap: S.md }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <View style={{ flex: 1, gap: 2 }}>
          <T variant="small" style={{ color: C.muted }} numberOfLines={1}>
            {m.match.stage}
          </T>
          <T variant="small" style={{ color: C.text, fontWeight: '700' }}>
            {fmtDate(m.match.kickoff, true)}
          </T>
        </View>
        {locked ? <Pill label="Validé ✓" color={C.green} /> : <Pill label="À jouer" color={C.gold} />}
      </Row>
      <Row style={{ justifyContent: 'space-between' }}>
        <View style={styles.team}>
          <TeamDot color={m.home?.color} size={14} />
          <T style={{ fontWeight: '800', textAlign: 'center' }}>{m.home?.name}</T>
        </View>
        {locked ? (
          <Row style={{ gap: S.sm }}>
            <Text style={styles.num}>{m.mine!.home}</Text>
            <Text style={styles.dash}>-</Text>
            <Text style={styles.num}>{m.mine!.away}</Text>
          </Row>
        ) : (
          <>
            <Stepper value={h} onChange={setH} />
            <Text style={styles.dash}>-</Text>
            <Stepper value={a} onChange={setA} />
          </>
        )}
        <View style={styles.team}>
          <TeamDot color={m.away?.color} size={14} />
          <T style={{ fontWeight: '800', textAlign: 'center' }}>{m.away?.name}</T>
        </View>
      </Row>
      {canPlay &&
        (locked ? (
          <T variant="small" style={{ color: C.muted, textAlign: 'center' }}>
            Ton prono est enregistré. Rendez-vous après le match pour tes points.
          </T>
        ) : (
          <>
            <Button title={`Valider ${h} - ${a}`} icon="checkmark-circle" loading={busy} onPress={save} />
            <T variant="small" style={{ color: C.faint, textAlign: 'center', marginTop: -4 }}>
              Règle le score avec + et −, puis valide. Une fois validé, il ne change plus.
            </T>
          </>
        ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  team: { flex: 1, alignItems: 'center', gap: 6 },
  step: { width: 44, height: 36, borderRadius: R.sm, backgroundColor: C.cardAlt, alignItems: 'center', justifyContent: 'center' },
  meRow: { backgroundColor: C.goldSoft, borderRadius: R.sm, marginHorizontal: -8, paddingHorizontal: 8, paddingVertical: 6 },
  how: { gap: S.sm },
  howStep: { flexDirection: 'row', alignItems: 'flex-start', gap: S.md },
  howNum: { width: 24, height: 24, borderRadius: 12, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' },
  howNumText: { color: C.bg, fontWeight: '900', fontSize: 13 },
  num: { color: C.text, fontSize: 30, fontWeight: '900', fontVariant: ['tabular-nums'], minWidth: 30, textAlign: 'center' },
  dash: { color: C.faint, fontSize: 22, fontWeight: '900' },
  pts: { fontSize: 20, fontWeight: '900' },
  rank: { color: C.muted, width: 24, fontWeight: '800' },
  nick: { color: C.faint, fontWeight: '600', fontSize: 12 },
  bar: { height: 6, borderRadius: 3, backgroundColor: C.border, overflow: 'hidden' },
  barFill: { height: 6, borderRadius: 3, backgroundColor: C.gold },
  q: { flexDirection: 'row', alignItems: 'center', gap: S.sm, paddingVertical: 10 },
  qLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.border },
  qPts: { color: C.gold, fontWeight: '900', fontSize: 13 },
  betIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' },
});

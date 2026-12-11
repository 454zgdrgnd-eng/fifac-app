import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, Card, Chips, DemoBanner, Empty, Loading, Row, Screen, T, TeamDot } from '@/components/ui';
import { PRONO_POINTS } from '@/config';
import { C, R, S } from '@/constants/theme';
import { toast } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { fmtDate } from '@/lib/api';
import { getPronos, savePrediction, type PronoMatch } from '@/lib/pronos';

type Tab = 'a_venir' | 'resultats' | 'classement';

export default function Pronos() {
  const { data, loading, reload, refresh, refreshing } = useLoad(getPronos);
  const [tab, setTab] = useState<Tab>('a_venir');
  if (loading && !data) return <Loading />;
  if (!data) return null;

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <DemoBanner />
      <Chips<Tab>
        value={tab}
        onChange={setTab}
        options={[
          { value: 'a_venir', label: `À pronostiquer (${data.upcoming.length})` },
          { value: 'resultats', label: 'Mes résultats' },
          { value: 'classement', label: 'Classement' },
        ]}
      />
      {!data.me && <Button title="Connecte-toi pour jouer" icon="person-circle-outline" onPress={() => router.push('/profil')} />}

      {tab === 'a_venir' &&
        (data.upcoming.length ? (
          <>
            <T variant="small" style={{ color: C.muted }}>
              Score exact : +{PRONO_POINTS.exact} pts · bon résultat : +{PRONO_POINTS.outcome} pt. Modifiable jusqu&apos;au coup d&apos;envoi.
            </T>
            {data.upcoming.map((m) => (
              <PronoCard key={m.match.id} m={m} onSaved={reload} canPlay={!!data.me} />
            ))}
          </>
        ) : (
          <Empty icon="football-outline" title="Aucun match à pronostiquer" text="Les prochains matchs FIFAC apparaîtront ici." />
        ))}

      {tab === 'resultats' &&
        (data.past.length ? (
          data.past.map((m) => (
            <Card key={m.match.id} style={{ gap: S.sm }}>
              <T variant="small" style={{ color: C.muted }}>
                {m.tournament} · {m.match.stage}
              </T>
              <Row style={{ justifyContent: 'space-between' }}>
                <T style={{ flex: 1, fontWeight: '700' }}>
                  {m.home?.name} {m.match.home_score} - {m.match.away_score} {m.away?.name}
                </T>
                <Text style={[styles.pts, { color: m.points ? C.green : C.faint }]}>+{m.points ?? 0}</Text>
              </Row>
              <T variant="small" style={{ color: C.muted }}>
                Mon prono : {m.mine!.home} - {m.mine!.away}
                {m.points === PRONO_POINTS.exact ? ' · score exact 🎯' : m.points ? ' · bon résultat' : ''}
              </T>
            </Card>
          ))
        ) : (
          <Empty icon="time-outline" title="Pas encore de résultat" />
        ))}

      {tab === 'classement' && (
        <Card style={{ gap: S.md }}>
          {data.ranking.map((r, i) => (
            <Row key={r.userId} style={{ justifyContent: 'space-between' }}>
              <Row style={{ flex: 1 }}>
                <Text style={[styles.rank, i === 0 && { color: C.gold }]}>{i + 1}</Text>
                <View style={{ flex: 1 }}>
                  <T style={{ fontWeight: r.userId === data.me ? '900' : '700' }}>{r.pseudo}</T>
                  <T variant="small" style={{ color: C.muted }}>
                    {r.exact} score{r.exact > 1 ? 's' : ''} exact{r.exact > 1 ? 's' : ''} · {r.played} pronos
                  </T>
                </View>
              </Row>
              <Text style={[styles.pts, { color: C.gold }]}>{r.points}</Text>
            </Row>
          ))}
          {!data.ranking.length && <T style={{ color: C.muted }}>Le classement démarre au premier match terminé.</T>}
        </Card>
      )}
    </Screen>
  );
}

function Stepper({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <View style={{ alignItems: 'center', gap: 4 }}>
      <Pressable hitSlop={6} onPress={() => onChange(Math.min(20, value + 1))} style={styles.step}>
        <Ionicons name="chevron-up" size={18} color={C.gold} />
      </Pressable>
      <Text style={styles.num}>{value}</Text>
      <Pressable hitSlop={6} onPress={() => onChange(Math.max(0, value - 1))} style={styles.step}>
        <Ionicons name="chevron-down" size={18} color={C.gold} />
      </Pressable>
    </View>
  );
}

function PronoCard({ m, onSaved, canPlay }: { m: PronoMatch; onSaved: () => void; canPlay: boolean }) {
  const [h, setH] = useState(m.mine?.home ?? 0);
  const [a, setA] = useState(m.mine?.away ?? 0);
  const [busy, setBusy] = useState(false);
  const changed = !m.mine || m.mine.home !== h || m.mine.away !== a;

  const save = async () => {
    setBusy(true);
    try {
      await savePrediction(m.match, h, a);
      onSaved();
    } catch (e) {
      toast('Oups', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card style={{ gap: S.md }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T variant="small" style={{ color: C.muted }}>
          {m.tournament} · {m.match.stage}
        </T>
        <T variant="small" style={{ color: C.gold }}>
          {fmtDate(m.match.kickoff, true)}
        </T>
      </Row>
      <Row style={{ justifyContent: 'space-between' }}>
        <View style={styles.team}>
          <TeamDot color={m.home?.color} size={14} />
          <T style={{ fontWeight: '800', textAlign: 'center' }}>{m.home?.name}</T>
        </View>
        <Stepper value={h} onChange={setH} />
        <Text style={styles.dash}>-</Text>
        <Stepper value={a} onChange={setA} />
        <View style={styles.team}>
          <TeamDot color={m.away?.color} size={14} />
          <T style={{ fontWeight: '800', textAlign: 'center' }}>{m.away?.name}</T>
        </View>
      </Row>
      {canPlay && (
        <Button
          title={m.mine && !changed ? 'Prono enregistré ✓' : m.mine ? 'Modifier mon prono' : 'Valider mon prono'}
          variant={m.mine && !changed ? 'ghost' : 'gold'}
          disabled={!changed}
          loading={busy}
          onPress={save}
        />
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  team: { flex: 1, alignItems: 'center', gap: 6 },
  step: { width: 36, height: 28, borderRadius: R.sm, backgroundColor: C.cardAlt, alignItems: 'center', justifyContent: 'center' },
  num: { color: C.text, fontSize: 30, fontWeight: '900', fontVariant: ['tabular-nums'], minWidth: 30, textAlign: 'center' },
  dash: { color: C.faint, fontSize: 22, fontWeight: '900' },
  pts: { fontSize: 20, fontWeight: '900' },
  rank: { color: C.muted, width: 24, fontWeight: '800' },
});

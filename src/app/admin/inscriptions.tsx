import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { Face } from '@/components/face';
import { Card, Chips, Empty, Loading, Row, Screen, T } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { confirm, toast, useAdminGuard } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { getTournaments } from '@/lib/api';
import { backend } from '@/lib/backend';
import { getFive, leaveFive, setPaid } from '@/lib/fives';
import type { Five, Registration, Tournament } from '@/lib/types';

/** Un événement où l'on s'inscrit : un five ou une compétition. */
type Ev = { key: string; kind: 'five' | 'tournoi'; id: string; label: string; date: string | null; price: string | null };

/** Une ligne d'inscrit, la même pour les fives et les compétitions. */
type Line = { id: string; name: string; profileId?: string | null; paid: boolean; phone?: string; note?: string | null; waiting?: boolean };

const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : 'date ?');

/** Président : toutes les inscriptions, fives et compétitions, avec qui a payé. */
export default function AdminInscriptions() {
  const ok = useAdminGuard();
  const base = useLoad(async () => {
    const [regs, tournaments, fives] = await Promise.all([
      backend.list<Registration>('registrations', { order: { column: 'created_at' } }),
      getTournaments(),
      backend.list<Five>('fives', { order: { column: 'date' } }).catch(() => [] as Five[]),
    ]);
    const now = Date.now() - 2 * 86400_000;
    const evs: Ev[] = [
      // Les fives à venir (et ceux des deux derniers jours, pour finir d'encaisser)
      ...fives
        .filter((f) => new Date(f.date).getTime() > now)
        .map((f) => ({ key: `f:${f.id}`, kind: 'five' as const, id: f.id, label: `Five · ${day(f.date)}`, date: f.date, price: f.price })),
      // Les compétitions qui ont des inscrits ou des inscriptions ouvertes
      ...tournaments
        .filter((t: Tournament) => t.registrations_open || regs.some((r) => r.tournament_id === t.id))
        .map((t: Tournament) => ({ key: `t:${t.id}`, kind: 'tournoi' as const, id: t.id, label: t.name, date: t.date, price: t.price ?? null })),
    ].sort((a, b) => (a.date ?? '9').localeCompare(b.date ?? '9'));
    return { regs, evs };
  });
  const [picked, setPicked] = useState<string | null>(null);
  const ev = base.data?.evs.find((e) => e.key === picked) ?? base.data?.evs[0] ?? null;
  const five = useLoad(async () => (ev?.kind === 'five' ? getFive(ev.id) : null), [ev?.key]);

  if (!ok || !base.data) return <Loading />;
  if (!base.data.evs.length) return <Empty icon="people-outline" title="Aucune inscription pour l'instant" />;
  const reload = () => {
    base.reload();
    five.reload();
  };

  const lines: Line[] =
    ev?.kind === 'five'
      ? [
          ...(five.data?.confirmed ?? []).map((s) => ({ id: s.id, name: s.pseudo, profileId: s.user_id, paid: !!s.paid })),
          ...(five.data?.waitlist ?? []).map((s) => ({ id: s.id, name: s.pseudo, profileId: s.user_id, paid: !!s.paid, waiting: true })),
        ]
      : base.data.regs
          .filter((r) => r.tournament_id === ev?.id)
          .map((r) => ({ id: r.id, name: r.full_name, paid: !!r.paid, phone: r.phone, note: r.message }));
  const paid = lines.filter((l) => l.paid && !l.waiting).length;
  const inList = lines.filter((l) => !l.waiting).length;

  const togglePaid = async (l: Line) => {
    try {
      if (ev?.kind === 'five') await setPaid(l.id, !l.paid);
      else await backend.update('registrations', l.id, { paid: !l.paid });
      reload();
    } catch (e) {
      toast('Erreur', String(e));
    }
  };
  const remove = (l: Line) =>
    confirm(`Retirer ${l.name} ?`, '', async () => {
      try {
        if (ev?.kind === 'five') await leaveFive(l.id);
        else await backend.remove('registrations', l.id);
        reload();
      } catch (e) {
        toast('Erreur', String(e));
      }
    });

  return (
    <Screen refreshing={base.refreshing} onRefresh={reload}>
      <Chips value={ev?.key ?? null} onChange={setPicked} options={base.data.evs.map((e) => ({ value: e.key, label: e.label }))} />

      <Row style={{ gap: S.md }}>
        <Card style={styles.stat}>
          <Text style={styles.statN}>{inList}</Text>
          <T variant="small" style={{ color: C.muted }}>
            inscrits
          </T>
        </Card>
        {!!ev?.price && (
          <Card style={styles.stat}>
            <Text style={[styles.statN, { color: paid === inList ? C.green : C.gold }]}>
              {paid}/{inList}
            </Text>
            <T variant="small" style={{ color: C.muted }}>
              payés · {ev.price}
            </T>
          </Card>
        )}
      </Row>

      {!lines.length ? (
        <T style={{ color: C.muted, textAlign: 'center' }}>Personne pour l&apos;instant.</T>
      ) : (
        <Card style={{ gap: S.sm, paddingVertical: S.sm }}>
          {lines.map((l, i) => (
            <View key={l.id}>
              {l.waiting && !lines[i - 1]?.waiting && <Text style={styles.wait}>LISTE D&apos;ATTENTE</Text>}
              <Row style={styles.line}>
                <Face name={l.name} id={l.profileId} size={30} />
                <View style={{ flex: 1 }}>
                  <T style={{ fontWeight: '700' }} numberOfLines={1}>
                    {l.name}
                  </T>
                  {!!l.note && (
                    <T variant="small" style={{ color: C.muted }} numberOfLines={1}>
                      « {l.note} »
                    </T>
                  )}
                </View>
                {!!ev?.price && !l.waiting && (
                  <Pressable hitSlop={8} onPress={() => togglePaid(l)} style={[styles.pill, l.paid && { borderColor: C.green }]}>
                    <Ionicons name={l.paid ? 'checkmark-circle' : 'ellipse-outline'} size={16} color={l.paid ? C.green : C.faint} />
                    <Text style={[styles.pillText, { color: l.paid ? C.green : C.faint }]}>{l.paid ? 'Payé' : 'À payer'}</Text>
                  </Pressable>
                )}
                {!!l.phone && /\d{6}/.test(l.phone) && (
                  <Pressable hitSlop={10} onPress={() => Linking.openURL(`tel:${l.phone!.replace(/\s/g, '')}`)}>
                    <Ionicons name="call" size={19} color={C.gold} />
                  </Pressable>
                )}
                <Pressable hitSlop={10} onPress={() => remove(l)} accessibilityLabel={`Retirer ${l.name}`}>
                  <Ionicons name="close-circle-outline" size={20} color={C.faint} />
                </Pressable>
              </Row>
            </View>
          ))}
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  statN: { color: C.text, fontSize: 26, fontWeight: '900' },
  line: { gap: S.md, paddingVertical: 6 },
  wait: { color: C.faint, fontSize: 11, fontWeight: '800', letterSpacing: 1.2, marginTop: S.sm, marginBottom: 4 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  pillText: { fontSize: 12, fontWeight: '800' },
});

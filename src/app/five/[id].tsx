import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { Face } from '@/components/face';
import { FiveCard } from '@/components/five-card';
import { Button, Card, DemoBanner, Empty, Loading, Row, Screen, SectionTitle, T } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { confirm, toast } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { getMe } from '@/lib/api';
import { fiveStarted, getFive, getRatings, leaveFive, setPaid, type SignupView } from '@/lib/fives';
import { MemberName } from '@/components/member-name';

export default function FiveScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: b, loading, reload, refresh, refreshing } = useLoad(() => getFive(id), [id], 30_000);
  const me = useLoad(getMe);
  const ratings = useLoad(() => getRatings(id), [id]);
  if (loading && !b) return <Loading />;
  if (!b) return <Empty title="Five introuvable" />;
  const admin = !!me.data?.isAdmin;

  const run = async (fn: () => Promise<void>) => {
    try {
      await fn();
      reload();
    } catch (e) {
      toast('Erreur', e instanceof Error ? e.message : String(e));
    }
  };

  const noteOf = (u: string | null) => (u ? (ratings.data?.find((r) => r.user_id === u)?.rating ?? null) : null);
  const line = (s: SignupView, i: number) => (
    <Row key={s.id} style={{ justifyContent: 'space-between', minHeight: 32 }}>
      <Row style={{ flex: 1 }}>
        <Text style={{ color: C.faint, width: 22, fontWeight: '700' }}>{i + 1}</Text>
        <Face name={s.pseudo} id={s.user_id} size={28} />
        <MemberName
          userId={s.user_id}
          name={s.pseudo}
          style={{ color: C.text, fontSize: 15, fontWeight: s.user_id === me.data?.userId ? '800' : '500' }}
        />
      </Row>
      {noteOf(s.user_id) != null && (
        <Text style={{ color: noteOf(s.user_id)! >= 7 ? C.green : C.gold, fontWeight: '900', marginRight: admin ? S.lg : 0 }}>
          {noteOf(s.user_id)!.toFixed(1)}
        </Text>
      )}
      {admin && (
        <Row style={{ gap: S.lg }}>
          <Pressable hitSlop={8} onPress={() => run(() => setPaid(s.id, !s.paid))}>
            <Row style={{ gap: 4 }}>
              <Ionicons name={s.paid ? 'checkmark-circle' : 'ellipse-outline'} size={20} color={s.paid ? C.green : C.faint} />
              <T variant="small" style={{ color: s.paid ? C.green : C.faint }}>
                {s.paid ? 'Payé' : 'À payer'}
              </T>
            </Row>
          </Pressable>
          <Pressable hitSlop={8} onPress={() => confirm(`Retirer ${s.pseudo} ?`, '', () => run(() => leaveFive(s.id)))}>
            <Ionicons name="close-circle-outline" size={20} color={C.live} />
          </Pressable>
        </Row>
      )}
    </Row>
  );

  const paidCount = b.confirmed.filter((s) => s.paid).length;
  const rated = (ratings.data?.length ?? 0) > 0;

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <DemoBanner />
      <FiveCard b={b} onChange={reload} />
      {!!b.five.notes && <T style={{ color: C.muted }}>{b.five.notes}</T>}
      {b.five.kind === 'officiel' && (
        <Card gold onPress={() => router.push({ pathname: '/ligue/[id]', params: { id: b.five.id } })}>
          <Row>
            <Ionicons name="trophy" size={22} color={C.gold} />
            <View style={{ flex: 1 }}>
              <T variant="label" style={{ color: C.gold }}>
                FIFAC League
              </T>
              <T variant="small" style={{ color: C.muted }}>
                Équipes, scores en direct et classement du soir
              </T>
            </View>
            <Ionicons name="chevron-forward" size={18} color={C.gold} />
          </Row>
        </Card>
      )}

      <SectionTitle>
        {admin ? `Joueurs · ${paidCount}/${b.confirmed.length} payés` : rated ? 'Joueurs et notes' : 'Joueurs inscrits'}
      </SectionTitle>
      <Card>{b.confirmed.length ? b.confirmed.map(line) : <T style={{ color: C.muted }}>Personne pour l&apos;instant.</T>}</Card>
      {/* Président et admins 🪖 : les notes sur 10 une fois le five commencé */}
      {!!me.data?.isStaff && b.confirmed.length > 0 && fiveStarted(b.five.date) && (
        <Button
          title="Noter les joueurs (sur 10)"
          icon="star-outline"
          variant="ghost"
          onPress={() => router.push(`/admin/notes/${b.five.id}`)}
        />
      )}

      {b.waitlist.length > 0 && (
        <>
          <SectionTitle>Liste d&apos;attente</SectionTitle>
          <Card>{b.waitlist.map((s, i) => line(s, i))}</Card>
          <T variant="small" style={{ color: C.faint }}>
            Si un joueur se désiste, le premier de la liste d&apos;attente prend sa place automatiquement.
          </T>
        </>
      )}
      <View style={{ height: S.lg }} />
    </Screen>
  );
}

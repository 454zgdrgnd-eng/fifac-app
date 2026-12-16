import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { Face } from '@/components/face';
import { MemberName } from '@/components/member-name';
import { Button, Card, Empty, Loading, Pill, Row, Screen, T } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { getMe } from '@/lib/api';
import { getCallups, resultLine, scorersLine, type CallupView } from '@/lib/callups';
import { normName } from '@/lib/names';
import type { CallupPlayer } from '@/lib/types';

/** Convocations d'une sélection (Euro 2027…), de la plus récente à la première. */
export default function Convocations() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading, refreshing, refresh } = useLoad(() => getCallups(id), [id], 60_000);
  const me = useLoad(getMe);
  if (loading && !data) return <Loading />;
  if (!data) return <Empty title="Convocations introuvables" />;
  const t = data.tournament;
  const myId = me.data?.userId ?? null;
  const id_ = me.data?.identity;
  const myName = id_ ? normName(`${id_.first_name} ${id_.last_name}`) : null;
  const isMe = (p: CallupPlayer) => (!!myId && p.profile_id === myId) || (!!myName && normName(p.name) === myName);

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <Stack.Screen options={{ title: 'Convocations' }} />
      <T variant="h2">{t?.name ?? 'Sélection'}</T>
      {me.data?.isAdmin && (
        <Button
          title="Gérer les convocations"
          icon="create-outline"
          variant="ghost"
          onPress={() => router.push({ pathname: '/admin/convocations', params: { t: id } })}
        />
      )}
      {!data.callups.length ? (
        <Empty icon="people-outline" title="Pas encore de convocation" text="Les listes de la FIFAC apparaîtront ici." />
      ) : (
        <>
          {/* La convocation du moment en haut ; les précédentes en dessous, en grisé avec leur résultat */}
          {data.callups.map((c, i) => (
            <View key={c.id} style={i > 0 ? { opacity: 0.55 } : undefined}>
              {i === 1 && (
                <T variant="label" style={{ color: C.muted, marginBottom: S.sm }}>
                  Convocations précédentes
                </T>
              )}
              <CallupCard c={c} latest={i === 0} isMe={isMe} />
            </View>
          ))}
        </>
      )}
    </Screen>
  );
}

function CallupCard({ c, latest, isMe }: { c: CallupView; latest: boolean; isMe: (p: CallupPlayer) => boolean }) {
  const mine = c.players.find(isMe);
  const two = c.teamB.length > 0;
  return (
    <Card gold={latest} style={{ gap: S.sm }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T variant="h2">{c.final ? 'Liste finale' : `Convocation n°${c.number}`}</T>
        {c.final ? <Pill label="Officielle" color={C.gold} /> : latest ? <Pill label="Dernière" color={C.green} /> : null}
      </Row>
      {!!c.opponent && <T style={{ fontWeight: '800', color: C.text }}>⚔️ Match contre {c.opponent}</T>}
      {!!resultLine(c) && (
        <View style={{ backgroundColor: C.cardAlt, borderRadius: 10, padding: S.sm }}>
          <T style={{ fontWeight: '900', textAlign: 'center', color: C.gold }}>🏁 {resultLine(c)}</T>
          {!!scorersLine(c) && <T style={{ textAlign: 'center', color: C.text, marginTop: 4 }}>⚽ {scorersLine(c)}</T>}
          {!!c.motm_name && <T style={{ textAlign: 'center', color: C.text }}>⭐ Homme du match : {c.motm_name}</T>}
        </View>
      )}
      <T variant="small" style={{ color: C.muted }}>
        Publiée le {new Date(c.published_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}
      </T>
      {!!c.event_date && (
        <Row>
          <Ionicons name="calendar-outline" size={16} color={C.gold} />
          <T style={{ fontWeight: '700' }}>
            {new Date(c.event_date).toLocaleString('fr-FR', {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
              hour: '2-digit',
              minute: '2-digit',
            })}
          </T>
        </Row>
      )}
      {!!c.location && (
        <Row>
          <Ionicons name="location-outline" size={16} color={C.gold} />
          <T>{c.location}</T>
        </Row>
      )}
      {!!c.message && <T style={{ color: C.text }}>{c.message}</T>}

      {/* Le membre voit tout de suite s'il est convoqué */}
      {!!mine && (
        <View style={{ backgroundColor: C.goldSoft, borderRadius: 10, padding: S.sm }}>
          <T style={{ color: C.gold, fontWeight: '800', textAlign: 'center' }}>
            {mine.role === 'reserviste'
              ? '🕐 Tu es réserviste'
              : two
                ? `✅ Tu es convoqué en équipe ${mine.role === 'equipe_b' ? 'B' : 'A'} !`
                : '✅ Tu es convoqué !'}
          </T>
        </View>
      )}

      {/* Une ou deux équipes selon les matchs prévus */}
      <T variant="label" style={{ color: C.gold, marginTop: S.xs }}>
        {two ? 'Équipe A' : 'Convoqués'} ({c.teamA.length})
      </T>
      {c.teamA.map((p, i) => (
        <PlayerLine key={p.id} p={p} i={i} me={isMe(p)} />
      ))}
      {two && (
        <>
          <T variant="label" style={{ color: C.gold, marginTop: S.xs }}>
            Équipe B ({c.teamB.length})
          </T>
          {c.teamB.map((p, i) => (
            <PlayerLine key={p.id} p={p} i={i} me={isMe(p)} />
          ))}
        </>
      )}
      {!!c.reserves.length && (
        <>
          <T variant="label" style={{ color: C.muted, marginTop: S.xs }}>
            Réservistes ({c.reserves.length})
          </T>
          {c.reserves.map((p, i) => (
            <PlayerLine key={p.id} p={p} i={i} me={isMe(p)} />
          ))}
        </>
      )}
    </Card>
  );
}

function PlayerLine({ p, i, me }: { p: CallupPlayer; i: number; me: boolean }) {
  const open = () => router.push({ pathname: '/joueur/[id]', params: { id: p.profile_id ?? `n:${normName(p.name)}` } });
  return (
    <Pressable onPress={open}>
      <Row style={{ paddingVertical: 2 }}>
        <Text style={{ color: C.faint, width: 22, fontWeight: '700' }}>{i + 1}</Text>
        <Face name={p.name} id={p.profile_id ?? undefined} size={30} />
        <MemberName userId={p.profile_id} name={p.name} style={{ color: C.text, fontSize: 15, fontWeight: me ? '900' : '600', flex: 1 }} />
      </Row>
    </Pressable>
  );
}

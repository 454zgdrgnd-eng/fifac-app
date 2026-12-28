import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { ActionSheetIOS, Alert, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { Face } from '@/components/face';
import { MemberName } from '@/components/member-name';
import { Button, Card, Empty, Loading, Pill, Row, Screen, T } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { getMe } from '@/lib/api';
import { cardsLine, getCallups, isLive, respondCallup, resultLine, scorersLine, type CallupView } from '@/lib/callups';
import { confirm, toast } from '@/hooks/use-admin';
import { normName } from '@/lib/names';
import { getNameResolver } from '@/lib/official-names';
import type { CallupPlayer } from '@/lib/types';

/** Convocations avec le nom officiel des joueurs (nom de la carte, corrigé par le Président). */
async function getCallupsNamed(id: string) {
  const [d, names] = await Promise.all([getCallups(id), getNameResolver().catch(() => null)]);
  if (!names) return d;
  const fix = (p: CallupPlayer) => ({ ...p, name: names(p.profile_id, p.name) });
  return {
    ...d,
    callups: d.callups.map((c) => ({
      ...c,
      players: c.players.map(fix),
      list: c.list.map(fix),
      teamA: c.teamA.map(fix),
      teamB: c.teamB.map(fix),
      reserves: c.reserves.map(fix),
    })),
  };
}

/** Convocations d'une sélection (Euro 2027…), de la plus récente à la première. */
export default function Convocations() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading, refreshing, refresh } = useLoad(() => getCallupsNamed(id), [id], 60_000);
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
              <CallupCard c={c} latest={i === 0} isMe={isMe} myId={myId} onChange={refresh} />
            </View>
          ))}
        </>
      )}
    </Screen>
  );
}

function CallupCard({
  c,
  latest,
  isMe,
  myId,
  onChange,
}: {
  c: CallupView;
  latest: boolean;
  isMe: (p: CallupPlayer) => boolean;
  myId: string | null;
  onChange: () => void;
}) {
  const mine = c.players.find(isMe);
  const two = c.teamB.length > 0;
  const live = isLive(c);
  const open = latest && !c.result_at; // on peut encore répondre
  const count = (ps: CallupPlayer[]) => ps.filter((p) => p.response !== 'non').length;
  return (
    <Card gold={latest} style={{ gap: S.sm }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T variant="h2">{c.final ? 'Liste finale' : `Convocation n°${c.number}`}</T>
        {c.final ? <Pill label="Officielle" color={C.gold} /> : latest ? <Pill label="Dernière" color={C.green} /> : null}
      </Row>

      {/* Fiche du match : contre qui, quand, où */}
      {(!!c.opponent || !!c.event_date || !!c.location) && (
        <View style={styles.matchCard}>
          {!!c.opponent && <Text style={styles.vs}>⚔️ FIFAC vs {c.opponent}</Text>}
          {!!c.event_date && (
            <Row style={{ gap: 6 }}>
              <Ionicons name="calendar" size={16} color={C.gold} />
              <T style={{ fontWeight: '800', textTransform: 'capitalize' }}>
                {new Date(c.event_date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}
              </T>
              <Ionicons name="time" size={16} color={C.gold} style={{ marginLeft: 6 }} />
              <T style={{ fontWeight: '800' }}>
                {new Date(c.event_date).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':', 'h')}
              </T>
            </Row>
          )}
          {!!c.location && (
            <Pressable
              onPress={() => Linking.openURL(`https://maps.apple.com/?q=${encodeURIComponent(c.location!)}`).catch(() => {})}
              accessibilityLabel={`Itinéraire vers ${c.location}`}>
              <Row style={{ gap: 6 }}>
                <Ionicons name="location" size={16} color={C.gold} />
                <T style={{ fontWeight: '700', textDecorationLine: 'underline' }}>{c.location}</T>
              </Row>
            </Pressable>
          )}
          {!!c.message && <T style={{ color: C.text }}>📝 {c.message}</T>}
        </View>
      )}

      {/* Match en direct (le Président saisit le score) */}
      {live && (
        <View style={[styles.matchCard, { borderColor: C.live }]}>
          <Text style={{ color: C.live, fontWeight: '900', letterSpacing: 1 }}>🔴 EN DIRECT</Text>
          <Text style={styles.liveScore}>
            FIFAC {c.our_score ?? 0} – {c.their_score ?? 0} {c.opponent || 'Adversaire'}
          </Text>
          {!!scorersLine(c) && <T style={{ color: C.text }}>⚽ {scorersLine(c)}</T>}
          {!!cardsLine(c) && <T style={{ color: C.text }}>{cardsLine(c)}</T>}
        </View>
      )}

      {!!resultLine(c) && (
        <View style={{ backgroundColor: C.cardAlt, borderRadius: 10, padding: S.sm }}>
          <T style={{ fontWeight: '900', textAlign: 'center', color: C.gold }}>🏁 {resultLine(c)}</T>
          {!!scorersLine(c) && <T style={{ textAlign: 'center', color: C.text, marginTop: 4 }}>⚽ {scorersLine(c)}</T>}
          {!!cardsLine(c) && <T style={{ textAlign: 'center', color: C.text }}>{cardsLine(c)}</T>}
          {!!c.motm_name && <T style={{ textAlign: 'center', color: C.text }}>⭐ Homme du match : {c.motm_name}</T>}
        </View>
      )}
      <T variant="small" style={{ color: C.muted }}>
        Publiée le {new Date(c.published_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}
      </T>

      {/* Le membre voit tout de suite s'il est convoqué, et répond (une seule fois) */}
      {!!mine && (
        <View style={{ backgroundColor: C.goldSoft, borderRadius: 10, padding: S.sm, gap: S.sm }}>
          <T style={{ color: C.gold, fontWeight: '800', textAlign: 'center' }}>
            {mine.role === 'reserviste'
              ? '🕐 Tu es réserviste'
              : two
                ? `✅ Tu es convoqué en équipe ${mine.role === 'equipe_b' ? 'B' : 'A'} !`
                : '✅ Tu es convoqué !'}
          </T>
          {open && mine.profile_id === myId && !mine.response && (
            <Pressable onPress={() => askAnswer(mine, onChange)} style={styles.answer} accessibilityRole="button">
              <Text style={styles.answerText}>Réponds ici ›</Text>
            </Pressable>
          )}
          {!!mine.response && (
            <T style={{ textAlign: 'center', fontWeight: '700', color: mine.response === 'oui' ? C.green : C.live }}>
              {mine.response === 'oui' ? '✅ Présence confirmée' : '❌ Tu as décliné'}
            </T>
          )}
        </View>
      )}

      {/* Une ou deux équipes selon les matchs prévus */}
      <T variant="label" style={{ color: C.gold, marginTop: S.xs }}>
        {two ? 'Équipe A' : 'Convoqués'} ({count(c.teamA)})
      </T>
      {c.teamA.map((p, i) => (
        <PlayerLine key={p.id} p={p} i={i} me={isMe(p)} pending={open} />
      ))}
      {two && (
        <>
          <T variant="label" style={{ color: C.gold, marginTop: S.xs }}>
            Équipe B ({count(c.teamB)})
          </T>
          {c.teamB.map((p, i) => (
            <PlayerLine key={p.id} p={p} i={i} me={isMe(p)} pending={open} />
          ))}
        </>
      )}
      {!!c.reserves.length && (
        <>
          <T variant="label" style={{ color: C.muted, marginTop: S.xs }}>
            Réservistes ({count(c.reserves)})
          </T>
          {c.reserves.map((p, i) => (
            <PlayerLine key={p.id} p={p} i={i} me={isMe(p)} pending={open} />
          ))}
        </>
      )}
    </Card>
  );
}

/** ✅ confirmé · ❌ a décliné · ⏳ pas encore répondu (seulement tant qu'on peut répondre) */
function PlayerLine({ p, i, me, pending }: { p: CallupPlayer; i: number; me: boolean; pending: boolean }) {
  const open = () => router.push({ pathname: '/joueur/[id]', params: { id: p.profile_id ?? `n:${normName(p.name)}` } });
  return (
    <Pressable onPress={open}>
      <Row style={{ paddingVertical: 2 }}>
        <Text style={{ color: C.faint, width: 22, fontWeight: '700' }}>{i + 1}</Text>
        <Face name={p.name} id={p.profile_id ?? undefined} size={30} />
        <View style={{ flex: 1, opacity: p.response === 'non' ? 0.45 : 1 }}>
          <MemberName
            userId={p.profile_id}
            name={p.name}
            style={{
              color: C.text,
              fontSize: 15,
              fontWeight: me ? '900' : '600',
              textDecorationLine: p.response === 'non' ? 'line-through' : 'none',
            }}
          />
        </View>
        <Text style={{ fontSize: 15 }}>{p.response === 'oui' ? '✅' : p.response === 'non' ? '❌' : pending ? '⏳' : ''}</Text>
      </Row>
    </Pressable>
  );
}

/** Choix de la réponse : la fenêtre standard du téléphone (✅ / ❌), puis le motif d'un refus. Réponse définitive. */
function askAnswer(p: CallupPlayer, onDone: () => void) {
  const send = async (answer: 'oui' | 'non', reason?: string) => {
    try {
      await respondCallup(p.id, answer, reason);
      toast(answer === 'oui' ? 'Présence confirmée ✅' : 'Réponse envoyée au Président');
      onDone();
    } catch (e) {
      toast('Erreur', e instanceof Error ? e.message : String(e));
    }
  };
  const yes = () => confirm('Tu confirmes ta présence ?', 'Ta réponse est définitive.', () => send('oui'));
  const no = () => {
    const done = (reason?: string) =>
      confirm('Tu déclines la convocation ?', 'Ta réponse est définitive : le Président fera appel à un réserviste.', () =>
        send('non', reason),
      );
    if (Platform.OS === 'ios')
      Alert.prompt('Un motif ?', 'Facultatif, vu seulement par le Président (blessure, travail…).', [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Continuer', onPress: (v?: string) => done(v) },
      ]);
    else if (Platform.OS === 'web') {
      const v = window.prompt('Un motif ? (facultatif, vu seulement par le Président)');
      if (v !== null) done(v);
    } else done();
  };
  if (Platform.OS === 'ios')
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: 'Ta réponse à la convocation',
        message: 'Elle est définitive.',
        options: ['Annuler', '✅ Je serai là', '❌ Je ne peux pas'],
        cancelButtonIndex: 0,
        destructiveButtonIndex: 2,
      },
      (i) => (i === 1 ? yes() : i === 2 ? no() : undefined),
    );
  else if (Platform.OS === 'web') {
    if (window.confirm('Tu seras là ?\nOK = ✅ Je serai là · Annuler = autre choix')) yes();
    else if (window.confirm('❌ Tu ne peux pas venir ?')) no();
  } else
    Alert.alert('Ta réponse à la convocation', 'Elle est définitive.', [
      { text: 'Annuler', style: 'cancel' },
      { text: '❌ Je ne peux pas', style: 'destructive', onPress: no },
      { text: '✅ Je serai là', onPress: yes },
    ]);
}

const styles = StyleSheet.create({
  matchCard: { gap: 6, padding: S.md, borderRadius: 12, borderWidth: 1, borderColor: C.border, backgroundColor: C.cardAlt },
  vs: { color: C.text, fontSize: 19, fontWeight: '900' },
  liveScore: { color: C.text, fontSize: 22, fontWeight: '900' },
  answer: { alignSelf: 'center', paddingHorizontal: S.lg, paddingVertical: 8, borderRadius: 999, backgroundColor: C.gold },
  answerText: { color: C.bg, fontWeight: '900', fontSize: 15 },
});

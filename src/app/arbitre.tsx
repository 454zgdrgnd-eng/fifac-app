import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { MatchCard } from '@/components/cards';
import { Button, Card, DemoBanner, Empty, Loading, Row, Screen, SectionTitle, T, TeamDot } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { fmtDate, getMe, getTournamentBundle, getTournaments } from '@/lib/api';
import { backend } from '@/lib/backend';
import type { Five } from '@/lib/types';

/**
 * Espace arbitre : d'abord la liste de ses événements (fives et compétitions) ; on en touche un
 * et on ne voit plus que lui. Dans une compétition : LE match à arbitrer (en direct ou le prochain), puis les autres.
 */
export default function Arbitre() {
  // ?comp=… : une seule compétition
  const { comp } = useLocalSearchParams<{ comp?: string }>();
  const {
    data: all,
    loading,
    refresh,
    refreshing,
  } = useLoad(async () => {
    const me = await getMe();
    // Le Président voit tout ; un arbitre, seulement ce qu'on lui a confié
    const [tournaments, fives] = await Promise.all([
      me.isAdmin ? getTournaments().catch(() => []) : Promise.resolve([]),
      backend.list<Five>('fives', { order: { column: 'date' } }).catch(() => [] as Five[]),
    ]);
    const tIds = me.isAdmin ? tournaments.filter((t) => t.status !== 'termine' && !t.test).map((t) => t.id) : me.refTournaments;
    const since = Date.now() - 86400_000;
    const myFives = fives.filter(
      (f) => f.kind === 'officiel' && new Date(f.date).getTime() > since && (me.isAdmin || me.refFives.includes(f.id)),
    );
    const bundles = await Promise.all(tIds.map((t) => getTournamentBundle(t)));
    return { bundles: bundles.filter((b) => !!b), fives: me.isAdmin ? myFives.slice(0, 3) : myFives };
  });
  const [showDone, setShowDone] = useState(false);
  if (loading && !all) return <Loading />;
  const allComps = all?.bundles ?? [];
  const allFives = all?.fives ?? [];
  if (!allComps.length && !allFives.length)
    return (
      <Empty icon="flag-outline" title="Rien à arbitrer pour l'instant" text="Le Président te désignera pour un five ou une compétition." />
    );
  // Plusieurs événements : on choisit d'abord lequel (on ne voit pas tout mélangé)
  if (!comp && (allFives.length > 0 || allComps.length > 1))
    return <EventList comps={allComps} fives={allFives} refreshing={refreshing} onRefresh={refresh} />;
  const data = comp ? allComps.filter((b) => b.tournament.id === comp) : allComps;

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <DemoBanner />
      {data.map((b) => {
        const byTime = [...b.matches].sort((x, y) => (x.kickoff ?? '').localeCompare(y.kickoff ?? ''));
        const live = byTime.filter((m) => m.status === 'en_direct');
        const todo = byTime.filter((m) => m.status === 'a_venir');
        const done = byTime.filter((m) => m.status === 'termine');
        const next = live[0] ?? todo[0] ?? null;
        const team = (id: string | null) => b.teams.find((t) => t.id === id);
        return (
          <View key={b.tournament.id} style={{ gap: S.md }}>
            <T variant="h2">{b.tournament.name}</T>

            {/* LE match à arbitrer */}
            {next ? (
              <Card gold style={{ gap: S.md, borderWidth: 2 }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Text style={[styles.kicker, next.status === 'en_direct' && { color: C.live }]}>
                    {next.status === 'en_direct' ? '● MATCH EN COURS' : 'TON PROCHAIN MATCH'}
                  </Text>
                  <T variant="small" style={{ color: C.muted }}>
                    {next.stage}
                  </T>
                </Row>
                {[team(next.home_team_id), team(next.away_team_id)].map((t, i) => (
                  <Row key={i} style={{ gap: S.sm }}>
                    <TeamDot color={t?.color} size={14} />
                    <T variant="h3" style={{ flex: 1 }}>
                      {t?.name ?? '?'}
                    </T>
                    {next.status === 'en_direct' && <Text style={styles.score}>{i === 0 ? next.home_score : next.away_score}</Text>}
                  </Row>
                ))}
                {!!next.kickoff && next.status === 'a_venir' && (
                  <T variant="small" style={{ color: C.gold, fontWeight: '700' }}>
                    {fmtDate(next.kickoff, true)}
                  </T>
                )}
                <Button
                  title={next.status === 'en_direct' ? 'Reprendre le match' : 'Arbitrer ce match'}
                  icon={next.status === 'en_direct' ? 'radio' : 'play'}
                  onPress={() => router.push(`/admin/match/${next.id}`)}
                />
              </Card>
            ) : !b.matches.length ? (
              <Card style={{ alignItems: 'center', gap: 4 }}>
                <Ionicons name="calendar-outline" size={26} color={C.gold} />
                <T style={{ fontWeight: '800' }}>Les matchs ne sont pas encore programmés</T>
                <T variant="small" style={{ color: C.muted, textAlign: 'center' }}>
                  {b.tournament.date ? `Compétition le ${fmtDate(b.tournament.date)}. ` : ''}Ils apparaîtront ici dès que le Président aura
                  fait le programme.
                </T>
              </Card>
            ) : (
              <Card style={{ alignItems: 'center', gap: 4 }}>
                <Text style={{ fontSize: 28 }}>🏁</Text>
                <T style={{ fontWeight: '800' }}>Tous les matchs sont arbitrés</T>
                <T variant="small" style={{ color: C.muted }}>
                  Merci l&apos;arbitre 👏
                </T>
              </Card>
            )}

            {/* Les autres matchs */}
            {todo.filter((m) => m.id !== next?.id).length > 0 && (
              <>
                <SectionTitle>Ensuite</SectionTitle>
                {todo
                  .filter((m) => m.id !== next?.id)
                  .map((m) => (
                    <MatchCard key={m.id} match={m} teams={b.teams} href={`/admin/match/${m.id}`} />
                  ))}
              </>
            )}

            {done.length > 0 && (
              <Pressable onPress={() => setShowDone(!showDone)} style={styles.toggle} accessibilityRole="button">
                <T style={{ fontWeight: '800', flex: 1 }}>Matchs terminés ({done.length})</T>
                <Ionicons name={showDone ? 'chevron-up' : 'chevron-down'} size={18} color={C.muted} />
              </Pressable>
            )}
            {showDone && done.map((m) => <MatchCard key={m.id} match={m} teams={b.teams} href={`/admin/match/${m.id}`} />)}

            {/* Écran géant, expliqué (seulement quand il y a des matchs) */}
            {b.matches.length > 0 && (
              <Card onPress={() => router.push(`/ecran/${b.tournament.id}`)} link="Ouvrir l'écran géant" style={{ gap: 4 }}>
                <Row style={{ gap: S.sm }}>
                  <Ionicons name="tv-outline" size={20} color={C.gold} />
                  <T style={{ fontWeight: '800' }}>Écran géant</T>
                </Row>
                <T variant="small" style={{ color: C.muted }}>
                  Le score et le chrono en grand, à afficher sur une télé (téléphone en paysage, recopié par AirPlay ou câble).
                </T>
              </Card>
            )}
          </View>
        );
      })}
      {data.length > 0 && (
        <>
          <SectionTitle>Comment arbitrer</SectionTitle>
          {/* Comment ça marche, en 3 temps (une seule fois pour toutes les compétitions) */}
          <View style={styles.how}>
            {[
              ['play', "Coup d'envoi", 'Le chrono part tout seul.'],
              ['football', 'Buts et cartons', 'Choisis ⚽ / 🟨 / 🟥 puis touche le joueur.'],
              ['star', 'Fin du match', "Choisis l'homme du match."],
            ].map(([icon, t, d], i) => (
              <View key={t} style={styles.howItem}>
                <View style={styles.howNum}>
                  <Text style={styles.howNumText}>{i + 1}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Row style={{ gap: 6 }}>
                    <Ionicons name={icon as 'play'} size={14} color={C.gold} />
                    <T style={{ fontWeight: '800' }}>{t}</T>
                  </Row>
                  <T variant="small" style={{ color: C.muted }}>
                    {d}
                  </T>
                </View>
              </View>
            ))}
          </View>
        </>
      )}
    </Screen>
  );
}

type Bundle = NonNullable<Awaited<ReturnType<typeof getTournamentBundle>>>;

/** La liste de ses événements : un five ouvre sa FIFAC League, une compétition ouvre ses matchs. */
function EventList({
  comps,
  fives,
  refreshing,
  onRefresh,
}: {
  comps: Bundle[];
  fives: Five[];
  refreshing: boolean;
  onRefresh: () => void;
}) {
  return (
    <Screen refreshing={refreshing} onRefresh={onRefresh}>
      <DemoBanner />
      <T style={{ color: C.muted }}>Choisis l&apos;événement que tu arbitres.</T>
      {fives.length > 0 && <SectionTitle>Fives officiels</SectionTitle>}
      {fives.map((f) => (
        <Card key={f.id} gold onPress={() => router.push(`/ligue/${f.id}`)} link="Ouvrir la FIFAC League" style={{ gap: 6 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={styles.kicker}>FIFAC LEAGUE · FIVE OFFICIEL</Text>
            <Ionicons name="football" size={18} color={C.gold} />
          </Row>
          <T variant="h3" style={{ textTransform: 'capitalize' }}>
            {new Date(f.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })} ·{' '}
            {new Date(f.date).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':', 'h')}
          </T>
          <T variant="small" style={{ color: C.muted }}>
            Le Président lance la soirée, puis tu tiens les matchs : démarrer, buts, terminer.
          </T>
        </Card>
      ))}
      {comps.length > 0 && <SectionTitle>Compétitions</SectionTitle>}
      {comps.map((b) => {
        const live = b.matches.filter((m) => m.status === 'en_direct').length;
        const todo = b.matches.filter((m) => m.status === 'a_venir').length;
        const status = live
          ? `● ${live} match${live > 1 ? 's' : ''} en cours`
          : todo
            ? `${todo} match${todo > 1 ? 's' : ''} à arbitrer`
            : b.matches.length
              ? 'Tous les matchs sont arbitrés 🏁'
              : 'Matchs pas encore programmés';
        return (
          <Card
            key={b.tournament.id}
            onPress={() => router.push({ pathname: '/arbitre', params: { comp: b.tournament.id } })}
            link="Voir les matchs"
            style={{ gap: 6 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text style={[styles.kicker, !!live && { color: C.live }]}>{status.toUpperCase()}</Text>
              <Ionicons name="trophy-outline" size={18} color={C.gold} />
            </Row>
            <T variant="h3">{b.tournament.name}</T>
            {!!b.tournament.date && (
              <T variant="small" style={{ color: C.muted }}>
                {fmtDate(b.tournament.date)}
              </T>
            )}
          </Card>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  kicker: { color: C.gold, fontSize: 12, fontWeight: '900', letterSpacing: 1.2 },
  score: { color: C.text, fontSize: 26, fontWeight: '900' },
  how: { gap: S.sm, padding: S.md, borderRadius: R.md, backgroundColor: C.card, borderWidth: 1, borderColor: C.border },
  howItem: { flexDirection: 'row', gap: S.md, alignItems: 'flex-start' },
  howNum: { width: 22, height: 22, borderRadius: 11, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' },
  howNumText: { color: C.bg, fontWeight: '900', fontSize: 12 },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: S.md,
    borderRadius: R.md,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
  },
});

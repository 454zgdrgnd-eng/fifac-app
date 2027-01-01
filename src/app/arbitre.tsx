import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { MatchCard } from '@/components/cards';
import { Button, Card, DemoBanner, Empty, Loading, Row, Screen, SectionTitle, T, TeamDot } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { fmtDate, getMe, getTournamentBundle } from '@/lib/api';

/**
 * Espace arbitre : d'abord LE match à arbitrer (en direct ou le prochain), puis les autres.
 * Les matchs terminés sont repliés, l'écran géant expliqué à part.
 */
export default function Arbitre() {
  const { data, loading, refresh, refreshing } = useLoad(async () => {
    const me = await getMe();
    const bundles = await Promise.all(me.refTournaments.map((t) => getTournamentBundle(t)));
    return bundles.filter((b) => !!b);
  });
  const [showDone, setShowDone] = useState(false);
  if (loading && !data) return <Loading />;
  if (!data?.length)
    return <Empty icon="flag-outline" title="Aucune compétition à arbitrer" text="La FIFAC te désignera pour la prochaine." />;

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
            ) : (
              <Card style={{ alignItems: 'center', gap: 4 }}>
                <Text style={{ fontSize: 28 }}>🏁</Text>
                <T style={{ fontWeight: '800' }}>Tous les matchs sont arbitrés</T>
                <T variant="small" style={{ color: C.muted }}>
                  Merci l&apos;arbitre 👏
                </T>
              </Card>
            )}

            {/* Comment ça marche, en 3 temps */}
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
            {!b.matches.length && <T style={{ color: C.muted }}>Les matchs ne sont pas encore programmés.</T>}

            {done.length > 0 && (
              <Pressable onPress={() => setShowDone(!showDone)} style={styles.toggle} accessibilityRole="button">
                <T style={{ fontWeight: '800', flex: 1 }}>Matchs terminés ({done.length})</T>
                <Ionicons name={showDone ? 'chevron-up' : 'chevron-down'} size={18} color={C.muted} />
              </Pressable>
            )}
            {showDone && done.map((m) => <MatchCard key={m.id} match={m} teams={b.teams} href={`/admin/match/${m.id}`} />)}

            {/* Écran géant, expliqué */}
            <Card onPress={() => router.push(`/ecran/${b.tournament.id}`)} link="Ouvrir l'écran géant" style={{ gap: 4 }}>
              <Row style={{ gap: S.sm }}>
                <Ionicons name="tv-outline" size={20} color={C.gold} />
                <T style={{ fontWeight: '800' }}>Écran géant</T>
              </Row>
              <T variant="small" style={{ color: C.muted }}>
                Le score et le chrono en grand, à afficher sur une télé (téléphone en paysage, recopié par AirPlay ou câble).
              </T>
            </Card>
          </View>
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

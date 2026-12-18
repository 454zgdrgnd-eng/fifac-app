import { BirthdayCard } from '@/components/birthday-card';
import { RegistrationBadge } from '@/components/registration-badge';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { ArticleCard, MatchCard } from '@/components/cards';
import { CompGlyph, compKind } from '@/components/comp-icon';
import { FiveCard } from '@/components/five-card';
import { Laurel } from '@/components/laurel';
import { MonthlyBrowser } from '@/components/monthly-card';
import { Card, DemoBanner, KindChip, ErrorBox, Loading, Logo, Row, Screen, SectionTitle, T } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { useNames } from '@/hooks/use-names';
import { daysUntil, fmtDate, getChampions, getHome, getMe, type Champion, type Me } from '@/lib/api';
import { getNextFive } from '@/lib/fives';
import type { WeeklyTeam } from '@/lib/types';
import { getFeaturedCallup, isLive, scorersLine } from '@/lib/callups';
import { normName } from '@/lib/names';

export default function Home() {
  const { data, error, loading, refreshing, refresh } = useLoad(getHome, [], 30_000);
  const five = useLoad(getNextFive, [], 30_000);
  const champs = useLoad(() => getChampions(1, /coupe du monde/i));
  const me = useLoad(getMe);
  const featured = useLoad(getFeaturedCallup, [], 30_000); // 30 s : le score en direct se met à jour

  if (loading && !data) return <Loading />;

  const next = data?.tournaments.filter((t) => t.status !== 'termine' && t.date).sort((a, b) => (a.date! < b.date! ? -1 : 1))[0];
  const d = next ? daysUntil(next.date) : null;

  const compCard = next && (
    <Card key="c" gold onPress={() => router.push(`/tournoi/${next.id}`)} style={{ gap: S.md }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <KindChip kind="competition" />
        <RegistrationBadge t={next} />
      </Row>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <View style={{ flex: 1, gap: 2 }}>
          <T variant="h2" numberOfLines={2}>
            {next.name}
          </T>
          <T variant="small" style={{ color: C.muted }}>
            {fmtDate(next.date)}
          </T>
        </View>
        {d !== null && d > 0 && <Text style={styles.countdown}>J-{d}</Text>}
      </Row>
    </Card>
  );
  // Compétition (pas terminée) où je suis désigné arbitre.
  const refT = data?.tournaments.find((t) => t.status !== 'termine' && me.data?.refTournaments.includes(t.id));
  const fiveCard = five.data && <FiveCard key="f" b={five.data} onChange={five.reload} compact />;
  // Le rendez-vous le plus proche passe toujours en premier.
  const fiveFirst = !!five.data && (!next || new Date(five.data.five.date).getTime() < new Date(next.date!).getTime());
  const events = fiveFirst ? [fiveCard, compCard] : [compCard, fiveCard];

  return (
    <Screen
      topInset
      refreshing={refreshing}
      onRefresh={() => {
        refresh();
        five.reload();
        champs.reload();
        me.reload();
        featured.reload();
      }}>
      <View style={{ alignItems: 'center' }}>
        <Logo width={140} />
      </View>
      <DemoBanner />
      {error && <ErrorBox message={error} />}

      {/* Convocation à la une : jusqu'à ce que le Président publie le résultat du match */}
      {!!featured.data && <CallupHero f={featured.data} me={me.data ?? null} />}
      <BirthdayCard />

      {!!refT && (
        <Card onPress={() => router.push('/arbitre')} style={{ borderColor: C.muted }}>
          <Row>
            <Ionicons name="flag" size={22} color={C.text} />
            <View style={{ flex: 1 }}>
              <T variant="label" style={{ color: C.text }}>
                Tu es arbitre
              </T>
              <T variant="h3" numberOfLines={1}>
                {refT.name}
              </T>
            </View>
            <T variant="small" style={{ color: C.text, fontWeight: '800' }}>
              Feuilles de match
            </T>
            <Ionicons name="chevron-forward" size={18} color={C.text} />
          </Row>
        </Card>
      )}

      {events}

      {!!data?.live.length && (
        <>
          <SectionTitle>
            <Text style={{ color: C.live }}>●</Text> En direct
          </SectionTitle>
          {data.live.map((m) => (
            <MatchCard key={m.id} match={m} teams={data.teams} />
          ))}
        </>
      )}

      {data?.article && (
        <>
          <SectionTitle action="Le Journal" onAction={() => router.push('/journal')}>
            À la une
          </SectionTitle>
          <ArticleCard a={data.article} big />
        </>
      )}

      {data && (
        <>
          <SectionTitle action="Tout voir" onAction={() => router.push('/equipe-semaine')}>
            Équipe de la semaine
          </SectionTitle>
          {data.weekly ? (
            <WeeklyMini team={data.weekly} />
          ) : (
            <Card onPress={() => router.push('/equipe-semaine')} style={{ alignItems: 'center', paddingVertical: S.xl }}>
              <Ionicons name="people" size={28} color={C.gold} />
              <T style={{ color: C.muted }}>Publiée après le prochain five</T>
            </Card>
          )}

          <SectionTitle action="Tout voir" onAction={() => router.push('/joueurs-du-mois')}>
            Joueurs du mois
          </SectionTitle>
          <MonthlyBrowser awards={data.monthlyAll} />
        </>
      )}

      {!!champs.data?.[0] && (
        <>
          <SectionTitle action="Palmarès" onAction={() => router.push('/tournois')}>
            Dernier champion du monde
          </SectionTitle>
          <ChampionCard c={champs.data[0]} />
        </>
      )}
    </Screen>
  );
}

/** Équipe de la semaine en petit : 6 photos. */
function WeeklyMini({ team }: { team: WeeklyTeam }) {
  const nameOf = useNames();
  const players = team.players.filter((p) => p?.name && p.name !== '—');
  return (
    <Card style={{ gap: S.md }} onPress={() => router.push('/equipe-semaine')}>
      <View>
        <T variant="h3">Équipe de la semaine</T>
        <T variant="small" style={{ color: C.muted }}>
          {[team.title, fmtDate(team.date)].filter(Boolean).join(' · ')}
        </T>
      </View>
      <View style={styles.grid}>
        {players.map((p, i) => {
          const star = false;
          return (
            <View key={i} style={styles.cell}>
              <View>
                <Avatar name={p.name} url={p.photo_url} size={84} gold />
                {star && (
                  <View style={styles.star}>
                    <Ionicons name="star" size={10} color={C.bg} />
                  </View>
                )}
              </View>
              <Text style={[styles.cellName, star && { color: C.gold }]} numberOfLines={1}>
                {nameOf(p.name, p.profile_id)}
              </Text>
            </View>
          );
        })}
      </View>
    </Card>
  );
}

/** Vainqueur d'une compétition, dans une couronne de laurier. */
function ChampionCard({ c }: { c: Champion }) {
  return (
    <Card gold style={{ alignItems: 'center', gap: 2, paddingVertical: S.lg }} onPress={() => router.push(`/tournoi/${c.tournament.id}`)}>
      <Laurel size={200}>
        <CompGlyph kind={compKind(c.tournament.name)} size={26} />
        <Text style={styles.champ} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7}>
          {c.team}
        </Text>
      </Laurel>
      <Text style={styles.champT} numberOfLines={1}>
        {c.tournament.name}
      </Text>
      {!!c.tournament.edition && (
        <T variant="small" style={{ color: C.muted }}>
          {c.tournament.edition}
        </T>
      )}
    </Card>
  );
}

/** « 📣 LA FIFAC CONVOQUE SES JOUEURS · Match contre Lyon · sam. 15/01 · 20h · Five Paris 18 » */
function CallupHero({ f, me }: { f: NonNullable<Awaited<ReturnType<typeof getFeaturedCallup>>>; me: Me | null }) {
  const c = f.callup;
  const myName = me?.identity ? normName(`${me.identity.first_name} ${me.identity.last_name}`) : null;
  const mine = c.players.find((p) => (!!me?.userId && p.profile_id === me.userId) || (!!myName && normName(p.name) === myName));
  const when = c.event_date
    ? new Date(c.event_date)
        .toLocaleString('fr-FR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
        .replace(':', 'h')
    : null;
  const comp = f.tournament.name.split(/\s+[—–-]\s+/)[0];
  return (
    <Card gold onPress={() => router.push(`/convocations/${f.tournament.id}`)} style={{ gap: S.sm, borderWidth: 2 }}>
      {isLive(c) ? (
        <Text style={[styles.heroKicker, { color: C.live }]}>🔴 EN DIRECT</Text>
      ) : (
        <Text style={styles.heroKicker}>📣 LA FIFAC CONVOQUE SES JOUEURS</Text>
      )}
      {isLive(c) && (
        <>
          <Text style={{ color: C.text, fontSize: 26, fontWeight: '900' }}>
            FIFAC {c.our_score ?? 0} – {c.their_score ?? 0} {c.opponent || 'Adversaire'}
          </Text>
          {!!scorersLine(c) && <T style={{ color: C.text }}>⚽ {scorersLine(c)}</T>}
        </>
      )}
      {!isLive(c) && (
        <T variant="h2">
          {c.opponent ? `Match contre ${c.opponent}` : c.final ? `Liste finale · ${comp}` : `Convocation n°${c.number} · ${comp}`}
        </T>
      )}
      {!isLive(c) && (!!when || !!c.location) && (
        <Row style={{ flexWrap: 'wrap' }}>
          {!!when && (
            <Row style={{ gap: 4 }}>
              <Ionicons name="calendar-outline" size={15} color={C.gold} />
              <T style={{ fontWeight: '700', textTransform: 'capitalize' }}>{when}</T>
            </Row>
          )}
          {!!c.location && (
            <Row style={{ gap: 4 }}>
              <Ionicons name="location-outline" size={15} color={C.gold} />
              <T>{c.location}</T>
            </Row>
          )}
        </Row>
      )}
      <T variant="small" style={{ color: C.muted }}>
        {c.opponent ? `${comp} · ` : ''}
        {c.teamB.length ? `Équipe A ${c.teamA.length} · Équipe B ${c.teamB.length}` : `${c.teamA.length} convoqués`}
        {c.reserves.length ? ` · ${c.reserves.length} réserviste${c.reserves.length > 1 ? 's' : ''}` : ''}
      </T>
      {/* Statut puis lien, sur deux lignes (rien ne déborde) */}
      <View style={{ gap: 4 }}>
        <T style={{ fontWeight: '800', color: mine ? (mine.response === 'non' ? C.muted : C.green) : C.text }}>
          {mine
            ? mine.response === 'non'
              ? '❌ Tu as décliné'
              : !mine.response && !isLive(c)
                ? '⏳ Réponds à ta convocation'
                : mine.role === 'reserviste'
                  ? "🕐 T'es réserviste"
                  : "✅ T'es convoqué !"
            : 'Ton nom y est ? 👀'}
        </T>
        <T style={{ color: C.gold, fontWeight: '800', alignSelf: 'flex-end' }}>Voir la convocation ›</T>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  heroKicker: { color: C.gold, fontSize: 13, fontWeight: '900', letterSpacing: 1.2 },
  countdown: { color: C.gold, fontSize: 34, fontWeight: '900', letterSpacing: -1 },
  reg: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: S.sm,
    backgroundColor: C.card,
    borderRadius: R.md,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: S.md,
    paddingVertical: 12,
  },
  regText: { flex: 1, color: C.text, fontSize: 14, fontWeight: '600' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: S.md },
  cell: { width: '33.33%', alignItems: 'center', gap: 4 },
  cellName: { color: C.text, fontSize: 13, fontWeight: '700', maxWidth: '92%' },
  star: {
    position: 'absolute',
    right: -2,
    top: -2,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: C.gold,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: C.bg,
  },
  champ: { color: C.text, fontSize: 20, fontWeight: '900', textAlign: 'center', marginTop: 4 },
  champT: { color: C.gold, fontSize: 13, fontWeight: '800', letterSpacing: 0.5, textTransform: 'uppercase' },
});

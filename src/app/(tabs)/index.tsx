import { AbsenceCard, Bell } from '@/components/activite-parts';
import { BirthdayCard } from '@/components/birthday-card';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { ArticleCard, MatchCard } from '@/components/cards';
import { LigueLiveCard } from '@/components/ligue-parts';
import { MonthlyDuo, NextEvents, TitleHolders, TotwMini, TreveBanner, WeekFeed } from '@/components/home-parts';
import { BlockTitle, Card, DemoBanner, ErrorBox, Loading, Logo, Row, Screen, SectionTitle, T } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { getHome, getMe, type Me } from '@/lib/api';
import { getNextFive } from '@/lib/fives';
import { DEFAULT_GREETING, getGreeting } from '@/lib/greeting';
import { getLiveLeague } from '@/lib/ligue';
import { getCurrentTreve } from '@/lib/treve';
import { getFeaturedCallup, isLive, scorersLine } from '@/lib/callups';
import { normName } from '@/lib/names';

export default function Home() {
  const { data, error, loading, refreshing, refresh } = useLoad(getHome, [], 30_000);
  const five = useLoad(getNextFive, [], 30_000);
  const me = useLoad(getMe);
  const ligue = useLoad(getLiveLeague, [], 15_000); // soirée de FIFAC League en direct
  const featured = useLoad(getFeaturedCallup, [], 30_000); // 30 s : le score en direct se met à jour
  const treve = useLoad(getCurrentTreve, [], 5 * 60_000);
  const first = me.data?.identity?.first_name || me.data?.profile?.pseudo;
  const greeting = useLoad(() => getGreeting(me.data?.userId ?? null, me.data?.profile ?? null, first ?? null), [me.data?.userId, first]);

  if (loading && !data) return <Loading />;

  const next = data?.tournaments.filter((t) => t.status !== 'termine' && t.date).sort((a, b) => (a.date! < b.date! ? -1 : 1))[0];
  // Compétition (pas terminée) où je suis désigné arbitre.
  const refT = data?.tournaments.find((t) => t.status !== 'termine' && me.data?.refTournaments.includes(t.id));
  // Le five déjà affiché en direct (FIFAC League) n'est pas répété dans les rendez-vous
  const nextFive = ligue.data?.league && ligue.data.b.five.id === five.data?.five.id ? null : (five.data ?? null);

  return (
    <Screen
      topInset
      refreshing={refreshing}
      onRefresh={() => {
        refresh();
        five.reload();
        me.reload();
        featured.reload();
        ligue.reload();
        greeting.reload();
        treve.reload();
      }}>
      <View style={{ alignItems: 'center', gap: 4 }}>
        <Logo width={120} />
        {/* Cloche : notifications rattrapables (même effacées du téléphone) */}
        {!!me.data?.userId && (
          <View style={{ position: 'absolute', right: 0, top: 0 }}>
            <Bell />
          </View>
        )}
        {!!me.data?.userId && (
          <View style={{ alignItems: 'center', marginTop: S.md }}>
            <T variant="h2" style={{ textAlign: 'center' }}>
              {(greeting.data ?? DEFAULT_GREETING).title}
            </T>
            {!!greeting.data?.sub && <T style={{ color: C.gold, fontWeight: '700' }}>{greeting.data.sub}</T>}
          </View>
        )}
      </View>
      <DemoBanner />
      {error && <ErrorBox message={error} />}
      {!!me.data?.userId && <AbsenceCard />}

      {/* ───── EN CE MOMENT : ce qui se passe maintenant (direct, convocation, trêve, arbitrage) ───── */}
      {(!!featured.data || !!refT || !!ligue.data?.league || !!treve.data || !!data?.live.length) && (
        <BlockTitle icon="flash" title="En ce moment" sub={treve.data ? 'La FIFAC fait une pause' : 'Ça se passe maintenant'} />
      )}
      {/* Convocation à la une : jusqu'à ce que le Président publie le résultat du match */}
      {!!featured.data && <CallupHero f={featured.data} me={me.data ?? null} />}
      {!!ligue.data?.league && <LigueLiveCard data={ligue.data} />}
      {data?.live.map((m) => (
        <MatchCard key={m.id} match={m} teams={data.teams} />
      ))}
      {/* Trêve décidée par le Président */}
      {!!treve.data && <TreveBanner t={treve.data} />}
      {!!refT && (
        <Card onPress={() => router.push('/arbitre')} link="Feuilles de match" style={{ borderColor: C.muted }}>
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
          </Row>
        </Card>
      )}

      {/* ───── TES PROCHAINS RENDEZ-VOUS : five et compétition, centrés sur toi ───── */}
      {(!!nextFive || !!next) && (
        <>
          <BlockTitle icon="calendar" title="Tes rendez-vous" action="Programme" onAction={() => router.push('/tournois')} />
          <NextEvents five={nextFive} comp={next} />
        </>
      )}

      {/* ───── LE JOURNAL ───── */}
      {data?.article && (
        <>
          <BlockTitle
            icon="newspaper"
            title="Le Journal"
            sub="La dernière une"
            action="Tous les journaux"
            onAction={() => router.push({ pathname: '/journal', params: { section: 'journal', t: String(Date.now()) } })}
          />
          <ArticleCard a={data.article} big />
        </>
      )}

      {/* ───── LA VIE DE LA FIFAC : les 7 derniers jours ───── */}
      <BlockTitle icon="people" title="La vie de la FIFAC" sub="Les 7 derniers jours" />
      <BirthdayCard />
      <WeekFeed />

      {/* ───── LES DISTINCTIONS : équipe de la semaine, joueurs du mois ───── */}
      {(!!data?.weekly || !!data?.monthlyAll.length) && (
        <BlockTitle icon="ribbon" title="Les distinctions" sub="Les meilleurs de la FIFAC" />
      )}
      {data?.weekly && (
        <>
          <SectionTitle action="Tout voir" onAction={() => router.push('/equipe-semaine')}>
            Équipe de la semaine
          </SectionTitle>
          <TotwMini team={data.weekly} />
        </>
      )}
      {!!data?.monthlyAll.length && (
        <>
          <SectionTitle action="Tout voir" onAction={() => router.push('/joueurs-du-mois')}>
            Joueurs du mois
          </SectionTitle>
          <MonthlyDuo awards={data.monthlyAll} />
        </>
      )}

      {/* ───── PALMARÈS ───── */}
      <BlockTitle icon="trophy" title="Palmarès" sub="Le dernier champion" action="Histoire" onAction={() => router.push('/tournois')} />
      <TitleHolders />
    </Screen>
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
    <Card
      gold
      onPress={() => router.push(`/convocations/${f.tournament.id}`)}
      link="Voir la convocation"
      style={{ gap: S.sm, borderWidth: 2 }}>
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

import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { TournamentCard } from '@/components/cards';
import { CompIcon } from '@/components/comp-icon';
import { FiveCard } from '@/components/five-card';
import { DemoBanner, Empty, ErrorBox, ListGroup, ListRow, Loading, Screen, SectionTitle, T } from '@/components/ui';
import { SEASON } from '@/config';
import { C, Fonts, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { getPalmares, getTournaments } from '@/lib/api';
import { getNextFive } from '@/lib/fives';

export default function Tournois() {
  const { data, error, loading, refreshing, refresh } = useLoad(getTournaments);
  const five = useLoad(getNextFive, [], 30_000);
  const palmares = useLoad(getPalmares);
  if (loading && !data) return <Loading />;

  // L'Histoire : les éditions terminées seulement (une compétition y entre après sa finale)
  const history = (palmares.data ?? [])
    .map((g) => ({ ...g, editions: g.editions.filter((e) => !e.upcoming) }))
    .filter((g) => g.editions.length > 0);
  const years = history.flatMap((g) => g.editions.map((e) => (e.tournament.date ? new Date(e.tournament.date).getFullYear() : 9999)));
  const firstYear = years.length && Math.min(...years) < 9999 ? Math.min(...years) : null;
  // Le plus proche en premier.
  const upcoming = (data?.filter((t) => t.status !== 'termine') ?? []).sort((a, b) => ((a.date ?? '9') < (b.date ?? '9') ? -1 : 1));

  return (
    <Screen
      topInset
      refreshing={refreshing}
      onRefresh={() => {
        refresh();
        five.reload();
        palmares.reload();
      }}>
      <T variant="h1">Saison {SEASON.label}</T>
      <DemoBanner />
      {error && <ErrorBox message={error} />}
      {five.data && (
        <>
          <SectionTitle>Le five de la semaine</SectionTitle>
          <FiveCard b={five.data} onChange={five.reload} compact />
        </>
      )}
      {upcoming.length > 0 && <SectionTitle>Compétitions en cours et à venir</SectionTitle>}
      {upcoming.map((t) => (
        <TournamentCard key={t.id} t={t} />
      ))}
      {!five.data && !upcoming.length && <Empty icon="calendar-outline" title="Rien de prévu pour l'instant" />}

      {/* Histoire de la FIFAC : seulement les éditions terminées, avec leur vainqueur */}
      {history.length > 0 && (
        <View style={styles.historyHead}>
          <View style={styles.line} />
          <Text style={styles.stars}>★ ★ ★</Text>
          <Text style={styles.historyTitle}>Histoire de la FIFAC</Text>
          <Text style={styles.historySub}>{firstYear ? `Tous les champions depuis ${firstYear}` : 'Tous les champions'}</Text>
          <View style={styles.line} />
        </View>
      )}
      {history.map((g) => (
        <View key={g.name} style={{ gap: S.sm }}>
          {/* Le nom de la compétition, bien visible */}
          <View style={styles.compHead}>
            <CompIcon name={g.name} size={40} />
            <View style={{ flex: 1 }}>
              <Text style={styles.compName} numberOfLines={1}>
                {g.name.replace(/ FIFAC$/, '')}
              </Text>
              <Text style={styles.compSub}>
                {g.editions.length} édition{g.editions.length > 1 ? 's' : ''}
                {g.title ? '' : ' · hors titres'}
              </Text>
            </View>
          </View>
          <ListGroup>
            {g.editions.map(({ tournament: t, winner }) => (
              <ListRow
                key={t.id}
                title={[t.edition, t.date ? String(new Date(t.date).getFullYear()) : null].filter(Boolean).join(' · ') || t.name}
                subtitle={winner ? `🏆 ${winner}` : null}
                onPress={() => router.push(`/tournoi/${t.id}`)}
              />
            ))}
          </ListGroup>
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  historyHead: { alignItems: 'center', gap: 6, marginTop: S.xl, paddingVertical: S.md },
  line: { width: 90, height: 2, borderRadius: 1, backgroundColor: C.gold, opacity: 0.7 },
  stars: { color: C.gold, fontSize: 13, letterSpacing: 6, marginTop: S.sm },
  historyTitle: { color: C.text, fontFamily: Fonts.serif, fontSize: 32, fontWeight: '700', textAlign: 'center' },
  historySub: { color: C.muted, fontSize: 14, textAlign: 'center', marginBottom: S.sm },
  compHead: { flexDirection: 'row', alignItems: 'center', gap: S.md, marginTop: S.md },
  compName: { color: C.text, fontFamily: Fonts.serif, fontSize: 24, fontWeight: '700' },
  compSub: { color: C.muted, fontSize: 13 },
});

import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { plural } from '@/components/career-view';
import { Card, DemoBanner, Loading, Row, Screen, SectionTitle, T } from '@/components/ui';
import { HALL_OF_FAME } from '@/config';
import { C, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { getCareersCached, hofProgress, type Career } from '@/lib/career';
import { Face } from '@/components/face';

export default function HallOfFame() {
  const { data, loading, refreshing, refresh } = useLoad(getCareersCached);
  if (loading && !data) return <Loading />;

  const members = (data ?? []).filter((c) => c.hof.inducted);
  const close = (data ?? [])
    .filter((c) => !c.hof.inducted)
    .sort((a, b) => hofProgress(b) - hofProgress(a))
    .slice(0, 3);

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <DemoBanner />
      <View style={{ alignItems: 'center', gap: S.sm, paddingVertical: S.md }}>
        <Ionicons name="star" size={40} color={C.gold} />
        <T variant="h1">Hall of Fame</T>
        <T style={{ color: C.muted, textAlign: 'center' }}>Les légendes de la FIFAC. Il faut tout remplir :</T>
      </View>
      <Card gold style={{ gap: S.sm }}>
        {[
          `${HALL_OF_FAME.titles} compétitions remportées`,
          `${HALL_OF_FAME.awards} récompenses individuelles`,
          `${HALL_OF_FAME.weekly} sélections dans l'équipe de la semaine`,
        ].map((t) => (
          <Row key={t}>
            <Ionicons name="checkmark-circle-outline" size={18} color={C.gold} />
            <T>{t}</T>
          </Row>
        ))}
      </Card>

      <SectionTitle>Membres · {members.length}</SectionTitle>
      {members.length ? (
        members.map((c) => <Line key={c.profile.id} c={c} />)
      ) : (
        <T style={{ color: C.muted }}>Personne pour l&apos;instant. Qui sera le premier ?</T>
      )}

      {close.length > 0 && (
        <>
          <SectionTitle>Les plus proches</SectionTitle>
          {close.map((c) => (
            <Line key={c.profile.id} c={c} />
          ))}
        </>
      )}
    </Screen>
  );
}

function Line({ c }: { c: Career }) {
  return (
    <Card chevron onPress={() => router.push({ pathname: '/joueur/[id]', params: { id: c.profile.id } })} gold={c.hof.inducted}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Row style={{ flex: 1 }}>
          <Text style={styles.rating}>{c.rating}</Text>
          <Face name={c.cardName || c.profile.pseudo} id={c.profile.id} size={36} />
          <View style={{ flex: 1 }}>
            <T variant="h3">{c.cardName || c.profile.pseudo}</T>
            <T variant="small" style={{ color: C.muted }}>
              {plural(c.titles.length, 'titre')} · {plural(c.awards.length, 'récompense')} · {plural(c.weekly, 'sélection')}
            </T>
          </View>
        </Row>
        <T style={{ color: C.gold, fontWeight: '800' }}>{c.hof.met}/3</T>
      </Row>
    </Card>
  );
}

const styles = StyleSheet.create({
  rating: { color: C.gold, fontSize: 24, fontWeight: '900', width: 40 },
});

import { router } from 'expo-router';
import { View } from 'react-native';

import { RefereesCard } from '@/components/referees-card';
import { Button, Card, Empty, Loading, Row, Screen, SectionTitle, T } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { useAdminGuard } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { getTournaments } from '@/lib/api';

/** Président : qui arbitre quelle compétition (accès aux feuilles de match), et l'écran géant. */
export default function AdminArbitres() {
  const ok = useAdminGuard();
  const { data, refreshing, refresh } = useLoad(getTournaments);
  if (!ok || !data) return <Loading />;
  const list = data
    .filter((t) => t.status !== 'termine')
    .sort((a, b) => Number(!!a.test) - Number(!!b.test) || (a.date ?? '').localeCompare(b.date ?? ''));

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <Card style={{ gap: S.sm }}>
        <T style={{ fontWeight: '800' }}>Comment ça marche</T>
        <T variant="small" style={{ color: C.muted }}>
          1. Choisis une compétition ci-dessous et ajoute ses arbitres (n&apos;importe quel membre de l&apos;appli).
        </T>
        <T variant="small" style={{ color: C.muted }}>
          2. Chez eux, « Espace arbitre » apparaît dans Plus : ils y tiennent les feuilles de match (chrono, buts, cartons, homme du match).
        </T>
        <T variant="small" style={{ color: C.muted }}>
          3. Pour l&apos;afficher en grand, ouvre l&apos;écran géant et recopie l&apos;écran du téléphone sur la télé (AirPlay ou câble
          HDMI).
        </T>
      </Card>
      {!list.length && <Empty icon="flag-outline" title="Aucune compétition à venir" text="Crée d'abord la compétition dans Tournois." />}
      {list.map((t) => (
        <View key={t.id} style={{ gap: S.sm }}>
          <SectionTitle>
            {t.name}
            {t.edition ? ` · ${t.edition}` : ''}
          </SectionTitle>
          <RefereesCard tournamentId={t.id} />
          <Row style={{ gap: S.sm }}>
            <View style={{ flex: 1 }}>
              <Button title="Feuilles de match" icon="flag-outline" variant="ghost" onPress={() => router.push('/arbitre')} />
            </View>
            <View style={{ flex: 1 }}>
              <Button title="Écran géant" icon="tv-outline" variant="ghost" onPress={() => router.push(`/ecran/${t.id}`)} />
            </View>
          </Row>
        </View>
      ))}
    </Screen>
  );
}

import { View } from 'react-native';

import { Face } from '@/components/face';
import { MonthlyCard, MonthlyPlaceholder } from '@/components/monthly-card';
import { Card, DemoBanner, Loading, Row, Screen, T } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { useNames } from '@/hooks/use-names';
import { getMonthlyAwards, monthLabel } from '@/lib/player-photo';

/** Joueurs du mois : le joueur et le gardien du mois en cours, puis les mois précédents. Rien d'autre. */
export default function JoueursDuMois() {
  const { data, loading, refreshing, refresh } = useLoad(getMonthlyAwards);
  const nameOf = useNames();
  if (loading && !data) return <Loading />;
  const months = [...new Set((data ?? []).map((m) => m.month))];
  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <DemoBanner />
      {months.length ? <MonthlyCard awards={(data ?? []).filter((m) => m.month === months[0])} /> : <MonthlyPlaceholder />}
      {months.length > 1 && (
        <Card style={{ gap: S.md }}>
          <T variant="label">Les mois précédents</T>
          {months.slice(1).map((mo) => (
            <View key={mo} style={{ gap: 4 }}>
              <T style={{ fontWeight: '800' }}>{monthLabel(mo)}</T>
              {(data ?? [])
                .filter((m) => m.month === mo)
                .map((m) => (
                  <Row key={m.id} style={{ gap: 8 }}>
                    <Face name={m.name} id={m.profile_id} size={26} />
                    <T style={{ flex: 1 }}>{nameOf(m.name, m.profile_id)}</T>
                    <T variant="small" style={{ color: C.muted }}>
                      {m.category === 'joueur' ? 'Joueur du mois' : 'Gardien du mois'}
                    </T>
                  </Row>
                ))}
            </View>
          ))}
        </Card>
      )}
    </Screen>
  );
}

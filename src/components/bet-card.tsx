import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { C, S } from '@/constants/theme';
import { fmtDate } from '@/lib/api';
import { BET_TEMPLATES, ruleOf, type BetView } from '@/lib/bets';
import { Card, Row, T, type IconName } from './ui';

/** Un pari ouvert : titre, règle, date limite ; « Validé » une fois joué. */
export function BetCard({ b }: { b: BetView }) {
  const tpl = BET_TEMPLATES[b.bet.category];
  return (
    <Card gold={!b.mine} onPress={() => router.push({ pathname: '/jeux/pari/[id]', params: { id: b.bet.id } })} link={b.mine ? 'Voir mon prono' : 'Pronostiquer'} style={{ gap: S.sm }}>
      <Row style={{ gap: S.md }}>
        <View style={styles.betIcon}>
          <Ionicons name={tpl.icon as IconName} size={20} color={C.bg} />
        </View>
        <View style={{ flex: 1 }}>
          <T style={{ fontWeight: '800' }} numberOfLines={2}>
            {b.bet.title}
          </T>
          <T variant="small" style={{ color: C.muted }}>
            {ruleOf(b.bet)}
          </T>
        </View>
        {b.mine ? (
          <Row style={{ gap: 4 }}>
            <Ionicons name="lock-closed" size={14} color={C.green} />
            <T variant="small" style={{ color: C.green, fontWeight: '800' }}>
              Validé
            </T>
          </Row>
        ) : (
          <Ionicons name="chevron-forward" size={20} color={C.gold} />
        )}
      </Row>
      {!!b.bet.closes_at && (
        <T variant="small" style={{ color: C.gold }}>
          Jusqu&apos;au {fmtDate(b.bet.closes_at, true)}
        </T>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  betIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' },
});

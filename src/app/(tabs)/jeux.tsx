import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Card, DemoBanner, Row, Screen, T, type IconName } from '@/components/ui';
import { C, S, tint } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { getMyLeagues } from '@/lib/manager';
import { getPronos } from '@/lib/pronos';

/** Rubrique Jeux : on choisit son jeu. */
export default function Jeux() {
  const leagues = useLoad(getMyLeagues);
  const pronos = useLoad(getPronos);
  const nL = leagues.data?.leagues.length ?? 0;
  const nP = (pronos.data?.upcoming.filter((m) => !m.mine).length ?? 0) + (pronos.data?.bets.filter((b) => b.open && !b.mine).length ?? 0);

  return (
    <Screen topInset>
      <T variant="h1">Jeux</T>
      <DemoBanner />
      <Game
        icon="briefcase"
        title="FIFAC Manager"
        text="Ligues, mercato et duels entre potes"
        badge={nL ? `${nL} ligue${nL > 1 ? 's' : ''}` : 'Rejoindre'}
        onPress={() => router.push('/jeux/manager')}
      />
      <Game
        icon="analytics"
        title="Pronos FIFAC"
        text="Pronos spéciaux et scores des matchs"
        badge={nP ? `${nP} à jouer` : 'Classement'}
        onPress={() => router.push('/jeux/pronos')}
      />
      <T variant="small" style={{ color: C.faint, textAlign: 'center', marginTop: S.sm }}>
        Jeux gratuits entre membres : on gagne des points et des pièces virtuelles, jamais d&apos;argent. Rien ne s&apos;achète.
      </T>
    </Screen>
  );
}

function Game({ icon, title, text, badge, onPress }: { icon: IconName; title: string; text: string; badge: string; onPress: () => void }) {
  return (
    <Card gold onPress={onPress} link="Jouer" style={{ padding: S.lg, gap: 6 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <View style={styles.icon}>
          <Ionicons name={icon} size={26} color={C.bg} />
        </View>
        <Text style={styles.badge}>{badge}</Text>
      </Row>
      <T variant="h2">{title}</T>
      <T variant="small" style={{ color: C.muted }}>
        {text}
      </T>
    </Card>
  );
}

const styles = StyleSheet.create({
  icon: { width: 52, height: 52, borderRadius: 16, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' },
  badge: {
    color: C.gold,
    fontWeight: '800',
    fontSize: 12,
    backgroundColor: tint(C.gold),
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    overflow: 'hidden',
  },
});

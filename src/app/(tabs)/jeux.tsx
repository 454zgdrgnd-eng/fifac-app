import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Card, DemoBanner, Row, Screen, T, type IconName } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { getMyLeagues } from '@/lib/manager';
import { getPronos } from '@/lib/pronos';

/** Rubrique Jeux : on choisit son jeu. */
export default function Jeux() {
  const leagues = useLoad(getMyLeagues);
  const pronos = useLoad(getPronos);
  const nL = leagues.data?.leagues.length ?? 0;
  const nP = pronos.data?.upcoming.filter((m) => !m.mine).length ?? 0;

  return (
    <Screen topInset>
      <T variant="h1">Jeux</T>
      <DemoBanner />
      <Game
        icon="briefcase"
        title="FIFAC Manager"
        text="Ligues entre potes, mercato aux enchères, compo à chaque five et duels sur les notes des joueurs."
        badge={nL ? `${nL} ligue${nL > 1 ? 's' : ''}` : 'Rejoindre'}
        onPress={() => router.push('/jeux/manager')}
      />
      <Game
        icon="analytics"
        title="Pronos FIFAC"
        text="Pronostique les scores des matchs FIFAC. Score exact +3, bon résultat +1, et un classement sur la saison."
        badge={nP ? `${nP} à jouer` : 'Classement'}
        onPress={() => router.push('/jeux/pronos')}
      />
      <Card style={{ opacity: 0.6, borderStyle: 'dashed' }}>
        <Row>
          <View style={[styles.icon, { backgroundColor: C.cardAlt }]}>
            <Ionicons name="sparkles" size={24} color={C.faint} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <T variant="h3">Nouveau jeu</T>
            <T variant="small" style={{ color: C.muted }}>
              Bientôt…
            </T>
          </View>
        </Row>
      </Card>
    </Screen>
  );
}

function Game({ icon, title, text, badge, onPress }: { icon: IconName; title: string; text: string; badge: string; onPress: () => void }) {
  return (
    <Card gold onPress={onPress} style={{ padding: S.xl, gap: S.md }}>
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
      <Row>
        <T style={{ color: C.gold, fontWeight: '800' }}>Jouer</T>
        <Ionicons name="arrow-forward" size={16} color={C.gold} />
      </Row>
    </Card>
  );
}

const styles = StyleSheet.create({
  icon: { width: 52, height: 52, borderRadius: 16, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' },
  badge: {
    color: C.gold,
    fontWeight: '800',
    fontSize: 12,
    borderWidth: 1,
    borderColor: C.gold,
    borderRadius: R.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    overflow: 'hidden',
  },
});

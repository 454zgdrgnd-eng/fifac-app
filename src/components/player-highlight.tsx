import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text } from 'react-native';

import { C, S } from '@/constants/theme';
import { Face } from './face';
import { Card, Row, T, type IconName } from './ui';

/**
 * Joueur mis en avant (homme du match, leader d'un classement…), toujours de la même façon :
 * centré, l'intitulé en or, sa photo ronde, son nom, puis une ligne d'info et, au besoin, un chiffre en grand.
 */
export function PlayerHighlight({
  label,
  icon,
  name,
  id,
  sub,
  value,
  gold = true,
  size = 72,
  onPress,
}: {
  label: string;
  icon: IconName;
  name: string;
  id?: string | null;
  sub?: string | null;
  value?: string | null;
  gold?: boolean;
  size?: number;
  onPress?: () => void;
}) {
  return (
    <Card gold={gold} chevron={!!onPress} onPress={onPress} style={styles.card}>
      <Row style={{ gap: 6 }}>
        <Ionicons name={icon} size={15} color={C.gold} />
        <Text style={styles.label} numberOfLines={1} adjustsFontSizeToFit>
          {label.toUpperCase()}
        </Text>
      </Row>
      <Face name={name} id={id} size={size} />
      <T variant="h2" style={{ textAlign: 'center' }} numberOfLines={2}>
        {name}
      </T>
      {!!value && <Text style={styles.value}>{value}</Text>}
      {!!sub && (
        <T variant="small" style={{ color: C.muted, textAlign: 'center' }}>
          {sub}
        </T>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { alignItems: 'center', gap: 6, paddingVertical: S.lg },
  label: { color: C.gold, fontSize: 12, fontWeight: '800', letterSpacing: 1.2 },
  value: { color: C.gold, fontSize: 30, fontWeight: '900', letterSpacing: -0.5 },
});

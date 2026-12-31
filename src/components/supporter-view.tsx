import { StyleSheet, Text, View } from 'react-native';

import { C, R, S } from '@/constants/theme';
import type { Career } from '@/lib/career';
import { Face } from './face';
import { Card, T } from './ui';

/** Profil d'un supporter : membre de la communauté qui ne joue pas (pas de carte ni de palmarès). */
export function SupporterView({ c, own = false }: { c: Career; own?: boolean }) {
  return (
    <Card style={{ alignItems: 'center', gap: S.md, paddingVertical: S.xl }}>
      <Face name={c.cardName} id={c.profile.id} size={96} />
      <T variant="h2" style={{ textAlign: 'center' }}>
        {c.cardName}
      </T>
      <View style={styles.pill}>
        <Text style={styles.pillText}>SUPPORTER FIFAC 💛</Text>
      </View>
      <T variant="small" style={{ color: C.muted, textAlign: 'center' }}>
        {own
          ? 'Tu fais partie de la communauté FIFAC. Si tu te mets à jouer, le Président te donnera ta carte de joueur.'
          : 'Membre de la communauté FIFAC.'}
      </T>
    </Card>
  );
}

const styles = StyleSheet.create({
  pill: { borderWidth: 1, borderColor: C.gold, borderRadius: R.pill, paddingHorizontal: 12, paddingVertical: 4 },
  pillText: { color: C.gold, fontSize: 12, fontWeight: '900', letterSpacing: 1 },
});

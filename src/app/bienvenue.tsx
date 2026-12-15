import { Redirect, router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Logo } from '@/components/ui';
import { SLOGAN } from '@/config';
import { S } from '@/constants/theme';
import { useMember } from '@/lib/session';

/** Page d'entrée pour les visiteurs : le logo FIFAC sur fond noir, et la connexion. */
export default function Bienvenue() {
  const access = useMember();
  const insets = useSafeAreaInsets();
  if (access.member) return <Redirect href="/" />;
  return (
    <View style={[styles.wrap, { paddingBottom: insets.bottom + S.xl }]}>
      <View style={styles.center}>
        <Logo width={260} />
        <Text style={styles.slogan}>{SLOGAN.toUpperCase()}</Text>
      </View>
      <Button title="Connexion ou inscription" onPress={() => router.push('/profil')} style={{ alignSelf: 'stretch' }} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: '#000', paddingHorizontal: S.xl, alignItems: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: S.md },
  slogan: { color: '#E8DCC4', fontSize: 13, fontWeight: '800', letterSpacing: 4, opacity: 0.85 },
});

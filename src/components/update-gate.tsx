import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { APP_STORE_URL, APP_VERSION } from '@/config';
import { C, S } from '@/constants/theme';
import { backend } from '@/lib/backend';

import { Button, T } from './ui';

/**
 * Ancien build alors que la base a changé : on demande de mettre à jour (sinon des écrans pourraient bugger).
 * La version minimale est dans Supabase (data_versions « min_app »), changée avec les mises à jour de la base.
 */
export function UpdateGate() {
  const [old, setOld] = useState(false);
  useEffect(() => {
    let alive = true;
    backend
      .get<{ id: string; v: number }>('data_versions', 'min_app')
      .then((row) => alive && setOld(!!row && Number(row.v) > APP_VERSION))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  if (!old) return null;
  // Page de l'app sur l'App Store (une fois publiée), sinon l'App Store tout court
  const open = () => Linking.openURL(APP_STORE_URL || 'itms-apps://apps.apple.com/').catch(() => {});
  return (
    <View style={styles.wrap}>
      <Ionicons name="rocket-outline" size={56} color={C.gold} />
      <T variant="h1" style={{ textAlign: 'center' }}>
        Nouvelle version disponible
      </T>
      <T style={{ color: C.muted, textAlign: 'center' }}>
        La FIFAC a fait peau neuve. Mets à jour l&apos;appli pour continuer, sinon certains écrans risquent de ne plus marcher.
      </T>
      <Button title="Mettre à jour" icon="download-outline" onPress={open} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1000,
    backgroundColor: C.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: S.lg,
  },
});

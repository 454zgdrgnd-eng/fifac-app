import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { C, R, S } from '@/constants/theme';
import { getBusy, onBusy } from '@/lib/busy';

/** Voile « en cours » : on voit tout de suite que l'appui a été pris en compte, et on ne peut pas rappuyer. */
export function BusyOverlay() {
  const [msg, setMsg] = useState<string | null>(getBusy);
  useEffect(() => onBusy(setMsg), []);
  if (!msg) return null;
  return (
    <View style={styles.veil}>
      <View style={styles.box}>
        <ActivityIndicator color={C.gold} size="large" />
        <Text style={styles.text}>{msg}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  veil: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
  },
  box: {
    backgroundColor: C.card,
    borderRadius: R.lg,
    paddingVertical: S.lg,
    paddingHorizontal: S.xl,
    alignItems: 'center',
    gap: S.md,
    minWidth: 220,
  },
  text: { color: C.text, fontWeight: '700', fontSize: 15, textAlign: 'center' },
});

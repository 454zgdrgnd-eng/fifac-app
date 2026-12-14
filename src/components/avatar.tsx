import { Image, StyleSheet, Text, View } from 'react-native';

import { C } from '@/constants/theme';

export const initialsOf = (name: string) =>
  name
    .replace(/\./g, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');

/** Photo ronde d'un joueur, ou ses initiales s'il n'a pas de photo. */
export function Avatar({ name, url, size = 44, gold }: { name: string; url?: string | null; size?: number; gold?: boolean }) {
  const box = { width: size, height: size, borderRadius: size / 2 };
  return (
    <View style={[styles.box, box, gold && { borderColor: C.gold, borderWidth: 2 }]}>
      {url ? (
        <Image source={{ uri: url }} style={[StyleSheet.absoluteFill, box]} resizeMode="cover" />
      ) : (
        <Text style={[styles.init, { fontSize: size * 0.36 }]}>{initialsOf(name)}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: C.wine,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  init: { color: C.gold, fontWeight: '900' },
});

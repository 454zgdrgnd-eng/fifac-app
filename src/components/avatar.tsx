import { useEffect, useState } from 'react';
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
      {url && /\.png($|\?)/i.test(url) ? (
        <Cutout url={url} size={size} />
      ) : url ? (
        <Image source={{ uri: url }} style={[StyleSheet.absoluteFill, box]} resizeMode="cover" />
      ) : (
        <Text style={[styles.init, { fontSize: size * 0.36 }]}>{initialsOf(name)}</Text>
      )}
    </View>
  );
}

/**
 * Joueur détouré (fond transparent) : on cadre le haut de la photo (tête et épaules), un peu zoomé,
 * pour qu'il remplisse le rond au lieu d'y flotter tout petit.
 */
function Cutout({ url, size }: { url: string; size: number }) {
  const [ratio, setRatio] = useState<{ url: string; r: number } | null>(null);
  useEffect(() => {
    Image.getSize(
      url,
      (w, h) => w > 0 && h > 0 && setRatio({ url, r: h / w }),
      () => {},
    );
  }, [url]);
  const r = ratio && ratio.url === url ? ratio.r : 1;
  const w = Math.max(size * 1.75, size / r); // zoomé sur le visage, et toujours au moins la hauteur du rond
  const h = w * r;
  return (
    <View style={{ position: 'absolute', top: 0, left: 0, width: size, height: size, borderRadius: size / 2, overflow: 'hidden' }}>
      <Image
        source={{ uri: url }}
        style={{ position: 'absolute', top: size * 0.04, left: (size - w) / 2, width: w, height: h }}
        resizeMode="stretch"
      />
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

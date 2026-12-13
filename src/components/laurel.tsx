import type { ReactNode } from 'react';
import { View } from 'react-native';

import { C } from '@/constants/theme';

const LEAVES = 16;

/** Couronne de laurier dorée (deux branches) autour d'un contenu. */
export function Laurel({ size = 150, color = C.gold, children }: { size?: number; color?: string; children?: ReactNode }) {
  const r = size * 0.4;
  const c = size / 2;
  const lw = size * 0.07;
  const lh = size * 0.16;
  const leaves: ReactNode[] = [];
  for (let i = 0; i < LEAVES; i++) {
    // Branche gauche : du bas (≈105°) vers le haut (≈250°), angles à l'écran (y vers le bas)
    const phi = ((105 + (i * 145) / (LEAVES - 1)) * Math.PI) / 180;
    const out = i % 2 === 0 ? 1 : -1; // une feuille dehors, une dedans
    const rr = r + out * size * 0.028;
    const x = c + rr * Math.cos(phi);
    const y = c + rr * Math.sin(phi);
    const rot = (phi * 180) / Math.PI + 180 + out * -30;
    const scale = 1 - (0.3 * i) / (LEAVES - 1); // plus fines vers le haut
    const leaf = (mx: number, deg: number, key: string) => (
      <View
        key={key}
        style={{
          position: 'absolute',
          left: mx - lw / 2,
          top: y - lh / 2,
          width: lw,
          height: lh,
          borderRadius: lw,
          backgroundColor: color,
          opacity: 0.95,
          transform: [{ rotate: `${deg}deg` }, { scale }],
        }}
      />
    );
    leaves.push(leaf(x, rot, `l${i}`), leaf(size - x, -rot, `r${i}`));
  }
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* Tiges : deux arcs */}
      <View
        style={{
          position: 'absolute',
          left: c - r,
          top: c - r,
          width: r * 2,
          height: r * 2,
          borderRadius: r,
          borderWidth: 2,
          borderColor: 'transparent',
          borderLeftColor: color,
          borderRightColor: color,
          opacity: 0.8,
          transform: [{ rotate: '0deg' }],
        }}
      />
      {leaves}
      <View
        style={{
          position: 'absolute',
          left: c - size * 0.08,
          bottom: size * 0.06,
          width: size * 0.16,
          height: 3,
          borderRadius: 2,
          backgroundColor: color,
        }}
      />
      <View style={{ width: size * 0.62, alignItems: 'center', justifyContent: 'center' }}>{children}</View>
    </View>
  );
}

import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { C, R } from '@/constants/theme';
import { fmtPrice, getRegistrationSpots, type Spots } from '@/lib/api';
import type { Tournament } from '@/lib/types';

/* Places des compétitions, gardées 30 s (plusieurs cartes à l'écran = un seul appel). */
let cache: { at: number; p: Promise<Map<string, Spots>> } | null = null;
export function loadSpots(force = false) {
  if (force || !cache || Date.now() - cache.at > 30_000) cache = { at: Date.now(), p: getRegistrationSpots() };
  return cache.p;
}
export function useSpots() {
  const [spots, setSpots] = useState<Map<string, Spots> | null>(null);
  useEffect(() => {
    let alive = true;
    loadSpots().then((m) => alive && setSpots(m));
    return () => {
      alive = false;
    };
  }, []);
  return spots;
}

/** État des inscriptions d'une compétition : complète, fermée, ou ouverte avec son prix. */
export function registrationState(t: Tournament, spots: Map<string, Spots> | null) {
  if (t.selection || t.test) return null;
  const total = spots?.get(t.id)?.total ?? 0;
  const cap = t.capacity ?? null;
  // Plein : « COMPLET », même une fois les inscriptions fermées
  if (cap && total >= cap && (t.registrations_open || t.status === 'a_venir')) return { kind: 'full', waiting: total - cap } as const;
  if (!t.registrations_open) return t.status === 'a_venir' ? ({ kind: 'closed' } as const) : null;
  return { kind: 'open', price: fmtPrice(t.price), left: cap ? cap - total : null } as const;
}

/** Pastille : « 🔒 COMPLET », « 🔒 Inscriptions closes » ou « Inscriptions ouvertes · 20 € · 4 places ». */
export function RegistrationBadge({ t }: { t: Tournament }) {
  const spots = useSpots();
  const s = registrationState(t, spots);
  if (!s) return null;
  if (s.kind === 'full' || s.kind === 'closed') {
    const color = s.kind === 'full' ? C.live : C.muted;
    return (
      <View style={[styles.pill, { borderColor: color }]}>
        <Ionicons name="lock-closed" size={11} color={color} />
        <Text style={[styles.text, { color }]}>{s.kind === 'full' ? 'COMPLET' : 'INSCRIPTIONS CLOSES'}</Text>
      </View>
    );
  }
  const parts = [s.price, s.left !== null ? `${s.left} place${s.left > 1 ? 's' : ''}` : ''].filter(Boolean);
  return (
    <View style={[styles.pill, { borderColor: C.green }]}>
      <Text style={[styles.text, { color: C.green }]}>Inscriptions ouvertes{parts.length ? ` · ${parts.join(' · ')}` : ''}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: R.pill,
    borderWidth: 1,
  },
  text: { fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
});

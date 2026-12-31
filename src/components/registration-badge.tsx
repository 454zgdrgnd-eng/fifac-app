import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { C, R } from '@/constants/theme';
import { fmtPrice, getRegistrationSpots, type Spots } from '@/lib/api';
import type { Tournament } from '@/lib/types';

/* Places des compétitions, gardées 30 s (plusieurs cartes à l'écran = un seul appel). */
let cache: { at: number; p: Promise<Map<string, Spots>> } | null = null;
export function loadSpots(force = false) {
  if (force || !cache || Date.now() - cache.at > 30_000) {
    const p = getRegistrationSpots();
    cache = { at: Date.now(), p };
    // Réponse ratée : on ne la garde pas, le prochain écran redemande
    p.catch(() => {
      if (cache?.p === p) cache = null;
    });
  }
  return cache.p;
}
/** null tant que le nombre d'inscrits n'est pas connu (jamais un faux « 0 »). force : recompter tout de suite. */
export function useSpots(force = false) {
  const [spots, setSpots] = useState<Map<string, Spots> | null>(null);
  useEffect(() => {
    let alive = true;
    loadSpots(force)
      .then((m) => alive && setSpots(m))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [force]);
  return spots;
}

/** État des inscriptions d'une compétition : complète, fermée, ou ouverte avec son prix. */
export function registrationState(t: Tournament, spots: Map<string, Spots> | null) {
  if (t.selection || t.test) return null;
  const cap = t.capacity ?? null;
  // Nombre d'inscrits pas encore connu : ouvert ou fermé, mais sans compter les places
  if (cap && !spots) return t.registrations_open ? ({ kind: 'open', price: fmtPrice(t.price), left: null } as const) : null;
  const total = spots?.get(t.id)?.total ?? 0;
  // Plein : « COMPLET », même une fois les inscriptions fermées
  if (cap && total >= cap && (t.registrations_open || t.status === 'a_venir')) return { kind: 'full', waiting: total - cap } as const;
  if (!t.registrations_open) return t.status === 'a_venir' ? ({ kind: 'closed' } as const) : null;
  return { kind: 'open', price: fmtPrice(t.price), left: cap ? cap - total : null } as const;
}

/** Pastille : « 🔒 COMPLET · LISTE D'ATTENTE », « 🔒 Inscriptions closes » ou « Inscriptions ouvertes · 20 € · 4 places ». */
export function RegistrationBadge({ t, spots: given }: { t: Tournament; spots?: Map<string, Spots> | null }) {
  const own = useSpots();
  const s = registrationState(t, given !== undefined ? given : own);
  if (!s) return null;
  if (s.kind === 'full' || s.kind === 'closed') {
    const color = s.kind === 'full' ? C.live : C.muted;
    return (
      <View style={[styles.pill, { borderColor: color }]}>
        <Ionicons name="lock-closed" size={11} color={color} />
        <Text style={[styles.text, { color }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
          {s.kind === 'closed' ? 'INSCRIPTIONS CLOSES' : t.registrations_open ? "COMPLET · LISTE D'ATTENTE" : 'COMPLET'}
        </Text>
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
    flexShrink: 1, // ne déborde jamais de la carte
  },
  text: { fontSize: 11, fontWeight: '800', letterSpacing: 0.5, flexShrink: 1 },
});

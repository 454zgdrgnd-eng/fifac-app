import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';

/* =====================================================================
   L'appli sans réseau.
   Chaque lecture réussie est gardée sur le téléphone. Sans réseau, on
   ressert la dernière version (au lieu d'un message rouge), un bandeau
   discret le signale, et tout se recharge dès que le réseau revient.
   ===================================================================== */

export const OFFLINE_MESSAGE = 'Pas de réseau 📶 Réessaie quand tu captes.';
const PREFIX = 'fifac.cache.v1:';

/** Erreur de connexion (et pas une vraie erreur du serveur). */
export function isNetworkError(e: unknown) {
  const msg = typeof e === 'string' ? e : ((e as { message?: string } | null)?.message ?? '');
  return /network request failed|failed to fetch|fetch failed|network ?error|load failed|internet connection|timed? ?out|aborted/i.test(
    msg,
  );
}

/* ---------- État : en ligne / hors ligne ---------- */

type State = { offline: boolean; since: number | null };
let state: State = { offline: false, since: null };
const listeners = new Set<(s: State) => void>();
const onlineListeners = new Set<() => void>();
let ping: (() => Promise<boolean>) | null = null;
let timer: ReturnType<typeof setInterval> | null = null;

/** Petite requête qui dit si le réseau est revenu (fournie par le backend). */
export function setPing(fn: () => Promise<boolean>) {
  ping = fn;
}

function emit() {
  listeners.forEach((l) => l(state));
}

export function setOffline() {
  if (state.offline) return;
  state = { offline: true, since: Date.now() };
  emit();
  // Toutes les 15 s, on regarde si le réseau est revenu
  if (!timer)
    timer = setInterval(() => {
      ping?.()
        .then((ok) => ok && setOnline())
        .catch(() => {});
    }, 15_000);
}

export function setOnline() {
  if (!state.offline) return;
  state = { offline: false, since: null };
  if (timer) clearInterval(timer);
  timer = null;
  emit();
  onlineListeners.forEach((l) => l());
}

/** Quand le réseau revient : les écrans se rechargent tout seuls. */
export function onBackOnline(fn: () => void) {
  onlineListeners.add(fn);
  return () => {
    onlineListeners.delete(fn);
  };
}

export function useOffline() {
  const [s, setS] = useState(state);
  useEffect(() => {
    listeners.add(setS);
    return () => {
      listeners.delete(setS);
    };
  }, []);
  return s;
}

/* ---------- Copie des dernières lectures ---------- */

type Entry = { at: number; json: string };
const memory = new Map<string, Entry>();
/** Date de la plus ancienne copie servie pendant la coupure (pour « mis à jour il y a… »). */
let oldestServed: number | null = null;

export function cachePut(key: string, data: unknown) {
  let json: string;
  try {
    json = JSON.stringify(data ?? null);
  } catch {
    return;
  }
  const prev = memory.get(key);
  memory.set(key, { at: Date.now(), json });
  if (prev?.json === json) return; // rien de neuf : pas besoin de réécrire
  AsyncStorage.setItem(PREFIX + key, JSON.stringify({ at: Date.now(), json })).catch(() => {});
}

export async function cacheGet<T>(key: string): Promise<T | undefined> {
  let e = memory.get(key);
  if (!e) {
    try {
      const raw = await AsyncStorage.getItem(PREFIX + key);
      if (raw) {
        e = JSON.parse(raw) as Entry;
        memory.set(key, e);
      }
    } catch {
      e = undefined;
    }
  }
  if (!e) return undefined;
  oldestServed = oldestServed === null ? e.at : Math.min(oldestServed, e.at);
  try {
    return JSON.parse(e.json) as T;
  } catch {
    return undefined;
  }
}

export const lastUpdate = () => oldestServed;

/** À la déconnexion : on efface les copies (elles appartiennent au compte). */
export async function cacheClear() {
  memory.clear();
  oldestServed = null;
  try {
    const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(PREFIX));
    if (keys.length) await AsyncStorage.multiRemove(keys);
  } catch {
    // tant pis
  }
}

/** Le réseau répond : la copie servie n'est plus d'actualité. */
export function resetServed() {
  oldestServed = null;
}

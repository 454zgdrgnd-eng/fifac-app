import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState } from 'react-native';

import type { MatchBundle } from './api';
import { backend, type TableName } from './backend';
import type { Goal, Match } from './types';

/**
 * Feuille de match utilisable sans réseau (gymnase, terrain sans 4G) :
 * chaque action de l'arbitre est appliquée tout de suite à l'écran, gardée sur le téléphone,
 * puis envoyée au serveur dans l'ordre dès que le réseau revient. Rien n'est perdu, même si l'appli est fermée.
 */

export type RefOp =
  | { id: string; matchId: string; k: 'update'; table: 'matches'; rowId: string; values: Partial<Match> & Record<string, unknown> }
  | { id: string; matchId: string; k: 'insert'; table: 'goals'; values: Goal }
  | { id: string; matchId: string; k: 'remove'; table: 'goals'; rowId: string };

/** Action à ajouter (l'identifiant est donné par la file). */
export type NewRefOp = { [K in RefOp['k']]: Omit<Extract<RefOp, { k: K }>, 'id'> }[RefOp['k']];

type Done = RefOp & { doneAt: number };

const OUTBOX_KEY = 'fifac.ref_outbox.v1';
const BUNDLE_KEY = (id: string) => `fifac.ref_bundle.v1.${id}`;

let outbox: RefOp[] = [];
let done: Done[] = [];
let loaded = false;
let flushing = false;
let offline = false;
let lastError: string | null = null;
const listeners = new Set<() => void>();

export const newId = () =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });

const notify = () => listeners.forEach((l) => l());
const save = () => AsyncStorage.setItem(OUTBOX_KEY, JSON.stringify(outbox)).catch(() => {});

async function load() {
  if (loaded) return;
  loaded = true;
  try {
    const raw = await AsyncStorage.getItem(OUTBOX_KEY);
    if (raw) outbox = [...(JSON.parse(raw) as RefOp[]), ...outbox];
  } catch {
    // stockage illisible : on repart d'une file vide
  }
  notify();
}

/** Erreur de réseau (on réessaiera) ou refus du serveur (on abandonne l'action). */
const isNetworkError = (msg: string) => /network|fetch|timed? ?out|offline|internet|connexion|abort|socket|load failed/i.test(msg);

async function send(op: RefOp) {
  if (op.k === 'update') return backend.update(op.table, op.rowId, op.values);
  if (op.k === 'insert') return backend.insert(op.table, op.values as unknown as Record<string, unknown>);
  return backend.remove(op.table as TableName, op.rowId);
}

/** Envoie les actions en attente, dans l'ordre. S'arrête à la première coupure de réseau. */
export async function flush() {
  await load();
  if (flushing || !outbox.length) return;
  flushing = true;
  try {
    while (outbox.length) {
      const op = outbox[0];
      try {
        await send(op);
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        // Un but déjà arrivé sur le serveur (réponse perdue en route) : c'est bon
        if (!/Déjà enregistré/.test(msg)) {
          if (isNetworkError(msg)) {
            offline = true;
            return;
          }
          lastError = msg; // refus du serveur : l'action est abandonnée pour ne pas bloquer les suivantes
        }
      }
      offline = false;
      outbox.shift();
      done.push({ ...op, doneAt: Date.now() });
      await save();
      notify();
    }
  } finally {
    flushing = false;
    done = done.filter((d) => Date.now() - d.doneAt < 120_000);
    notify();
  }
}

/** Nouvelle action de l'arbitre : affichée tout de suite, envoyée dès que possible. */
export function enqueue(...ops: NewRefOp[]) {
  outbox.push(...ops.map((o) => ({ ...o, id: newId() }) as RefOp));
  save();
  notify();
  flush();
}

export const pendingFor = (matchId: string) => outbox.filter((o) => o.matchId === matchId);
export const syncState = () => ({ pending: outbox.length, offline, lastError });
export function takeError() {
  const e = lastError;
  lastError = null;
  return e;
}

export function onSync(l: () => void) {
  listeners.add(l);
  load();
  return () => {
    listeners.delete(l);
  };
}

/** Feuille de match vue par l'arbitre : état du serveur + ses actions pas encore envoyées (ou envoyées après ce chargement). */
export function applyOps(bundle: MatchBundle, fetchedAt: number): MatchBundle {
  const ops = [...done.filter((d) => d.matchId === bundle.match.id && d.doneAt >= fetchedAt), ...pendingFor(bundle.match.id)];
  if (!ops.length) return bundle;
  let match = bundle.match;
  let goals = bundle.goals;
  for (const op of ops) {
    if (op.k === 'update') match = { ...match, ...op.values } as Match;
    else if (op.k === 'insert') goals = goals.some((g) => g.id === op.values.id) ? goals : [...goals, op.values];
    else goals = goals.filter((g) => g.id !== op.rowId);
  }
  return { ...bundle, match, goals: [...goals].sort((a, b) => (a.minute ?? 0) - (b.minute ?? 0)) };
}

/** Dernière feuille connue, gardée sur le téléphone (pour l'ouvrir même sans réseau). */
export async function cacheBundle(bundle: MatchBundle) {
  await AsyncStorage.setItem(BUNDLE_KEY(bundle.match.id), JSON.stringify(bundle)).catch(() => {});
}
export async function cachedBundle(id: string): Promise<MatchBundle | null> {
  try {
    const raw = await AsyncStorage.getItem(BUNDLE_KEY(id));
    return raw ? (JSON.parse(raw) as MatchBundle) : null;
  } catch {
    return null;
  }
}

// Réessaie régulièrement, et dès que l'appli revient au premier plan
setInterval(() => {
  if (outbox.length) flush();
}, 4_000);
AppState.addEventListener('change', (s) => {
  if (s === 'active') flush();
});

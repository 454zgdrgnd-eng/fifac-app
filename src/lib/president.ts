import { useEffect, useState } from 'react';

import { backend } from './backend';
import type { President } from './types';

/**
 * Le président de la FIFAC : son nom et son pseudo s'affichent en or (avec une couronne) dans le fil,
 * les commentaires, les classements… pour le distinguer des autres membres.
 */
let current: string | null | undefined; // undefined = pas encore chargé
let loading: Promise<string | null> | null = null;
const listeners = new Set<(id: string | null) => void>();

export function loadPresident(force = false): Promise<string | null> {
  if (!force && current !== undefined) return Promise.resolve(current);
  if (!force && loading) return loading;
  loading = backend
    .get<President>('president', '1')
    .then((r) => r?.profile_id ?? null)
    .catch(() => null)
    .then((id) => {
      current = id;
      loading = null;
      listeners.forEach((l) => l(id));
      return id;
    });
  return loading;
}

/** Identifiant du compte du président (null tant qu'il n'est pas connu). */
export function usePresidentId() {
  const [id, setId] = useState<string | null>(current ?? null);
  useEffect(() => {
    listeners.add(setId);
    loadPresident().then(setId);
    return () => {
      listeners.delete(setId);
    };
  }, []);
  return id;
}

/** Le premier président qui ouvre l'appli devient le président affiché (une seule fois). */
export async function claimPresidencyIfEmpty() {
  const me = await backend.userId();
  if (!me) return;
  const id = await loadPresident(true);
  if (id) return;
  await backend.upsert('president', { id: '1', profile_id: me });
  await loadPresident(true);
}

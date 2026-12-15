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

/* ---------- Admins : nom en argent avec un casque 🪖 ---------- */

let adminIds: Set<string> | undefined;
let adminLoading: Promise<Set<string>> | null = null;
const adminListeners = new Set<(ids: Set<string>) => void>();

export function loadAdminIds(force = false): Promise<Set<string>> {
  if (!force && adminIds) return Promise.resolve(adminIds);
  if (!force && adminLoading) return adminLoading;
  adminLoading = backend
    .rpcRows<string | { admin_ids: string }>('admin_ids')
    .then((rows) => new Set(rows.map((r) => (typeof r === 'string' ? r : r.admin_ids))))
    .catch(() => new Set<string>())
    .then((ids) => {
      adminIds = ids;
      adminLoading = null;
      adminListeners.forEach((l) => l(ids));
      return ids;
    });
  return adminLoading;
}

/** Les identifiants des admins (vide tant qu'ils ne sont pas chargés). */
export function useAdminIds() {
  const [ids, setIds] = useState<Set<string>>(adminIds ?? new Set());
  useEffect(() => {
    adminListeners.add(setIds);
    loadAdminIds().then(setIds);
    return () => {
      adminListeners.delete(setIds);
    };
  }, []);
  return ids;
}

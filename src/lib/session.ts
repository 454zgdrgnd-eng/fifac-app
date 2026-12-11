import { useEffect, useState } from 'react';

import { getMe } from './api';

/**
 * Accès à l'appli : seuls les membres (code d'invitation validé + profil créé)
 * voient toute l'appli. Les autres voient la page d'accueil visiteur.
 */
const listeners = new Set<() => void>();

/** À appeler après une connexion, une création de profil, une déconnexion… */
export const sessionChanged = () => listeners.forEach((l) => l());

export function useMember() {
  const [state, setState] = useState({ loading: true, member: false });
  useEffect(() => {
    let alive = true;
    const load = () =>
      getMe()
        .then((m) => alive && setState({ loading: false, member: m.isMember && !!m.profile }))
        .catch(() => alive && setState({ loading: false, member: false }));
    load();
    listeners.add(load);
    return () => {
      alive = false;
      listeners.delete(load);
    };
  }, []);
  return state;
}

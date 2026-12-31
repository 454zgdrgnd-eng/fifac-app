import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { getMe } from './api';
import { backend } from './backend';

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
    let retry: ReturnType<typeof setTimeout> | null = null;
    let tries = 0;
    const load = () =>
      getMe()
        .then((m) => {
          tries = 0;
          if (alive) setState({ loading: false, member: m.isMember && !!m.profile });
        })
        .catch(() => {
          // Réseau qui revient, session en cours de renouvellement… : on garde l'état connu et on réessaie,
          // au lieu de renvoyer un membre connecté vers « Connecte-toi »
          if (!alive) return;
          if (tries++ < 4) retry = setTimeout(load, 1500 * tries);
          else setState((s) => (s.loading ? { loading: false, member: false } : s));
        });
    load();
    listeners.add(load);
    const offAuth = backend.onAuthChange(load);
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') load();
    });
    return () => {
      alive = false;
      if (retry) clearTimeout(retry);
      listeners.delete(load);
      offAuth();
      sub.remove();
    };
  }, []);
  return state;
}

/**
 * Dernière activité : à chaque ouverture de l'appli (au plus une fois toutes les 10 minutes),
 * on note l'heure. Seul le Président la voit, dans Espace président > Membres.
 */
import { AppState } from 'react-native';

import { DEMO_MODE } from '@/config';
import { backend } from './backend';

let last = 0;

export function touchActivity() {
  if (DEMO_MODE || Date.now() - last < 10 * 60_000) return;
  backend
    .userId()
    .then((u) => {
      if (!u) return; // pas encore connecté : on réessaiera à la prochaine ouverture
      last = Date.now();
      return backend.rpc('touch_activity');
    })
    .catch(() => {
      last = 0;
    });
}

touchActivity();
AppState.addEventListener('change', (s) => {
  if (s === 'active') touchActivity();
});

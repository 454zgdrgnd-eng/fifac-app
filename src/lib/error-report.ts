import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { backend } from './backend';

/**
 * Rapports de bugs : quand l'appli plante ou qu'une erreur inattendue arrive chez un membre,
 * un petit rapport technique est envoyé au serveur (message, écran, téléphone, version). Le président le lit
 * dans Espace président > Rapports d'erreurs. Aucun contenu personnel (photos, messages…) n'est envoyé.
 */

let screen: string | null = null;
const sent = new Set<string>();
let count = 0;

/** Écran affiché en ce moment (pour savoir où le bug est arrivé). */
export const setCurrentScreen = (path: string) => {
  screen = path;
};

export async function reportError(error: unknown, fatal = false) {
  try {
    const e = error instanceof Error ? error : new Error(String(error));
    const message = (e.message || 'Erreur inconnue').slice(0, 500);
    // Pas deux fois le même bug, et pas plus de 20 rapports par lancement de l'appli
    const key = `${message}|${screen}`;
    if (sent.has(key) || count >= 20) return;
    sent.add(key);
    count++;
    const me = await backend.userId();
    if (!me) return; // rapports envoyés seulement par les membres connectés
    await backend.insert('app_errors', {
      user_id: me,
      message,
      stack: (e.stack ?? '').slice(0, 4000) || null,
      screen,
      platform: `${Platform.OS} ${String(Platform.Version)}`,
      app_version: Constants.expoConfig?.version ?? null,
      fatal,
      created_at: new Date().toISOString(),
    });
  } catch {
    // pas de réseau ou pas connecté : tant pis, on ne bloque jamais l'appli pour un rapport
  }
}

type GlobalHandler = (error: unknown, isFatal?: boolean) => void;
type ErrorUtilsShape = { getGlobalHandler(): GlobalHandler; setGlobalHandler(h: GlobalHandler): void };

/** Capte les erreurs non gérées de l'appli (à lancer une fois au démarrage). */
export function installErrorReporting() {
  const eu = (globalThis as unknown as { ErrorUtils?: ErrorUtilsShape }).ErrorUtils;
  if (!eu) return;
  const previous = eu.getGlobalHandler();
  eu.setGlobalHandler((error, isFatal) => {
    reportError(error, !!isFatal);
    previous(error, isFatal);
  });
}

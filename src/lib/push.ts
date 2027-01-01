import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { DEMO_MODE } from '@/config';
import { backend } from './backend';

// Afficher les notifications même quand l'appli est ouverte
if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export type PushResult = 'ok' | 'refused' | 'unavailable';

/** Demande l'autorisation et enregistre ce téléphone pour recevoir les notifications. */
export async function enablePush(): Promise<PushResult> {
  if (Platform.OS === 'web' || !Device.isDevice) return 'unavailable';
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'FIFAC',
      // eslint-disable-next-line import/namespace
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
  if (status !== 'granted') return 'refused';
  if (DEMO_MODE) return 'ok';
  // Pas encore connecté : on enregistrera le téléphone à la connexion (sinon le jeton n'appartient à personne)
  if (!(await backend.userId())) return 'ok';
  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  const token = (await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined)).data;
  await backend.rpc('register_push_token', { t: token });
  return 'ok';
}

/** Met à jour le jeton si l'autorisation a déjà été donnée (au lancement). */
export async function refreshPushIfAllowed() {
  if (Platform.OS === 'web' || !Device.isDevice) return;
  const { status } = await Notifications.getPermissionsAsync();
  if (status === 'granted') await enablePush().catch(() => {});
}

export async function pushStatus(): Promise<PushResult> {
  if (Platform.OS === 'web' || !Device.isDevice) return 'unavailable';
  const { status } = await Notifications.getPermissionsAsync();
  return status === 'granted' ? 'ok' : 'refused';
}

/** Envoi manuel à tout le monde (admins) — ex. « Le live commence ». */
export const notifyAll = (title: string, body: string, url?: string) => backend.rpc('notify_all', { title, body, url: url ?? null });

/** Envoi à des membres précis (président) — ex. « Le président t'a convoqué ». */
export const notifyUsers = (users: string[], title: string, body: string, url?: string) =>
  users.length ? backend.rpc('notify_users', { users, title, body, url: url ?? null }) : Promise.resolve();

import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Linking } from 'react-native';

import { markReadFromPush } from '@/lib/activite';
import { refreshPushIfAllowed } from '@/lib/push';

/** Ouvre la bonne page quand on touche une notification. */
export function NotificationRouter() {
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    refreshPushIfAllowed();
  }, []);
  useEffect(() => {
    if (!response) return;
    const content = response.notification.request.content;
    const url = content.data?.url;
    // Touchée sur le téléphone : elle ne reste pas « nouvelle » dans l'Activité
    markReadFromPush(content.title, url, response.notification.date).catch(() => {});
    if (typeof url !== 'string' || !url) return;
    if (url.startsWith('http')) Linking.openURL(url);
    else router.push(url as never);
  }, [response]);
  return null;
}

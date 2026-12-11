import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Linking } from 'react-native';

import { refreshPushIfAllowed } from '@/lib/push';

/** Ouvre la bonne page quand on touche une notification. */
export function NotificationRouter() {
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    refreshPushIfAllowed();
  }, []);
  useEffect(() => {
    const url = response?.notification.request.content.data?.url;
    if (typeof url !== 'string' || !url) return;
    if (url.startsWith('http')) Linking.openURL(url);
    else router.push(url as never);
  }, [response]);
  return null;
}

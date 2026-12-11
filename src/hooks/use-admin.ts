import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Platform } from 'react-native';

import { backend } from '@/lib/backend';

/** Vérifie que l'utilisateur est admin ; sinon renvoie vers la page de connexion. */
export function useAdminGuard() {
  const [ok, setOk] = useState<boolean | null>(null);
  useFocusEffect(
    useCallback(() => {
      backend.isAdmin().then((v) => {
        setOk(v);
        if (!v) router.replace('/admin');
      });
    }, []),
  );
  return ok;
}

export function confirm(title: string, message: string, onYes: () => void) {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n${message}`)) onYes();
    return;
  }
  Alert.alert(title, message, [
    { text: 'Annuler', style: 'cancel' },
    { text: 'Confirmer', style: 'destructive', onPress: onYes },
  ]);
}

export function toast(title: string, message = '') {
  if (Platform.OS === 'web') window.alert(message ? `${title}\n${message}` : title);
  else Alert.alert(title, message);
}

/** "2027-02-20 21:00" → ISO, ou null si vide / invalide. */
export function parseLocalDateTime(s: string): string | null {
  const m = s.trim().match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2}))?$/);
  if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3], m[4] ? +m[4] : 0, m[5] ? +m[5] : 0);
  return isNaN(d.getTime()) ? null : d.toISOString();
}

export function toLocalInput(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

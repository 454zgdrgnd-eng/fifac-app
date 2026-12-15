import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Platform } from 'react-native';

import { backend } from '@/lib/backend';

export { parseLocalDateTime, previewDateTime, toLocalInput } from '@/lib/dates';

/**
 * Vérifie les droits ; sinon renvoie vers l'espace admin.
 * « president » (par défaut) : pages réservées au Président. « staff » : aussi les admins 🪖 (fil, Temps forts, notes).
 */
export function useAdminGuard(level: 'president' | 'staff' = 'president') {
  const [ok, setOk] = useState<boolean | null>(null);
  useFocusEffect(
    useCallback(() => {
      (level === 'staff' ? backend.isStaff() : backend.isAdmin()).then((v) => {
        setOk(v);
        if (!v) router.replace('/admin');
      });
    }, [level]),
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

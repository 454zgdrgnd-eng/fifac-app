import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform } from 'react-native';

import { Button, ErrorBox, Field, Screen, T } from '@/components/ui';
import { C } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { getMe } from '@/lib/api';
import { isValidPhone, savePhone } from '@/lib/phone';

/** Comptes créés avant le téléphone obligatoire : on le demande une fois. */
export default function Telephone() {
  const me = useLoad(getMe);
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    if (!me.data?.userId) return;
    setBusy(true);
    setError(null);
    try {
      await savePhone(me.data.userId, phone);
      if (router.canGoBack()) router.back();
      else router.replace('/');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <Stack.Screen options={{ title: 'Ton téléphone', gestureEnabled: false, headerBackVisible: false }} />
        <T variant="h2">📱 Un dernier détail</T>
        <T style={{ color: C.muted }}>Ton numéro est maintenant obligatoire pour les inscriptions aux fives et aux compétitions.</T>
        <Field
          label="Téléphone"
          value={phone}
          onChangeText={setPhone}
          placeholder="06 12 34 56 78"
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
          autoFocus
        />
        <T variant="small" style={{ color: C.faint }}>
          Privé : seuls toi et le Président le voyez. Tu peux le changer dans ton profil.
        </T>
        {error && <ErrorBox message={error} />}
        <Button title="Enregistrer" icon="checkmark-circle" onPress={save} loading={busy} disabled={!isValidPhone(phone)} />
      </Screen>
    </KeyboardAvoidingView>
  );
}

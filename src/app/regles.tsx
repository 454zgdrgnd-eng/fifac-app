import { router, Stack } from 'expo-router';
import { useState } from 'react';

import { LegalSections } from '@/components/legal-page';
import { Button, Screen, T } from '@/components/ui';
import { C } from '@/constants/theme';
import { RULES } from '@/constants/legal';
import { toast } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { getMe } from '@/lib/api';
import { backend } from '@/lib/backend';

/** Règles de la communauté. Tant qu'elles ne sont pas acceptées, on ne peut pas publier ni commenter. */
export default function Regles() {
  const me = useLoad(getMe);
  const [busy, setBusy] = useState(false);
  const accepted = !!me.data?.profile?.rules_accepted_at;
  const canAccept = !!me.data?.profile && !accepted;

  const accept = async () => {
    if (!me.data?.userId) return;
    setBusy(true);
    try {
      await backend.update('profiles', me.data.userId, { rules_accepted_at: new Date().toISOString() });
      // Ensuite le téléphone, s'il manque
      if (!me.data.phone) router.replace('/telephone');
      else if (router.canGoBack()) router.back();
      else router.replace('/');
    } catch (e) {
      toast('Erreur', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Règles de la communauté', gestureEnabled: !canAccept, headerBackVisible: !canAccept }} />
      {canAccept && <T style={{ color: C.muted, textAlign: 'center' }}>Avant de continuer, lis et accepte les règles de la FIFAC.</T>}
      <LegalSections sections={RULES} />
      <Button
        title="Politique de confidentialité"
        icon="document-text-outline"
        variant="ghost"
        onPress={() => router.push('/confidentialite')}
      />
      {canAccept && <Button title="J'accepte les règles" icon="checkmark-circle" onPress={accept} loading={busy} />}
    </Screen>
  );
}

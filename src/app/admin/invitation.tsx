import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';

import { Button, Card, Field, Loading, Row, Screen, T } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { toast, useAdminGuard } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { backend } from '@/lib/backend';
import type { AppSettings } from '@/lib/types';

/** Code d'invitation : à donner aux membres de la commu pour créer leur compte. */
export default function AdminInvitation() {
  const ok = useAdminGuard();
  const { data, reload } = useLoad(() => backend.get<AppSettings>('app_settings', '1'));
  const [code, setCode] = useState<string | null>(null);
  const value = code ?? data?.invite_code ?? '';
  const save = async () => {
    const next = value.trim().toUpperCase();
    if (next.length < 4) return toast('Code trop court', '4 caractères minimum.');
    try {
      await backend.update('app_settings', '1', { invite_code: next });
      setCode(null);
      reload();
      toast('Code changé', `Nouveau code : ${next}. Les comptes déjà créés ne sont pas touchés.`);
    } catch (e) {
      toast('Erreur', String(e));
    }
  };
  if (!ok) return <Loading />;
  return (
    <Screen>
      <Card style={{ gap: S.md }}>
        <Row>
          <Ionicons name="key-outline" size={18} color={C.gold} />
          <T style={{ fontWeight: '800', flex: 1 }}>Code d&apos;invitation</T>
        </Row>
        <T variant="small" style={{ color: C.muted }}>
          Il faut ce code pour créer un compte. Donne-le seulement à la commu, et change-le s&apos;il circule trop.
        </T>
        <Field label="" value={value} onChangeText={setCode} autoCapitalize="characters" autoCorrect={false} />
        {code !== null && code.trim().toUpperCase() !== data?.invite_code && <Button title="Enregistrer le nouveau code" onPress={save} />}
      </Card>
    </Screen>
  );
}

import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Button, Card, Empty, Loading, Row, Screen, T } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { confirm, toast, useAdminGuard } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { backend } from '@/lib/backend';
import type { AppError, Profile } from '@/lib/types';

/** Bugs rencontrés par les membres : message, écran, téléphone, version. Pour savoir quoi corriger. */
async function getErrors() {
  const [errors, profiles] = await Promise.all([
    backend.list<AppError>('app_errors', { order: { column: 'created_at', ascending: false }, limit: 200 }),
    backend.list<Profile>('profiles').catch(() => [] as Profile[]),
  ]);
  const pseudo = new Map(profiles.map((p) => [p.id, p.pseudo]));
  return errors.map((e) => ({ ...e, who: e.user_id ? (pseudo.get(e.user_id) ?? 'Membre') : 'Visiteur' }));
}

export default function AdminErrors() {
  const ok = useAdminGuard();
  const { data, reload } = useLoad(getErrors, [], 30_000);
  const [open, setOpen] = useState<string | null>(null);
  if (!ok || !data) return <Loading />;

  const clear = () =>
    confirm('Tout effacer ?', 'Les rapports seront supprimés (à faire une fois les bugs corrigés).', async () => {
      try {
        for (const e of data) await backend.remove('app_errors', e.id);
        toast('Rapports effacés ✅');
        reload();
      } catch (err) {
        toast('Erreur', err instanceof Error ? err.message : String(err));
      }
    });

  return (
    <Screen>
      <T style={{ color: C.muted }}>
        Quand l&apos;appli plante chez un membre, un rapport arrive ici. Envoie-les à Claude pour qu&apos;il corrige le bug.
      </T>
      {!data.length ? (
        <Empty icon="checkmark-done-circle-outline" title="Aucun bug signalé" text="Tout roule pour l'instant 👌" />
      ) : (
        <>
          {data.map((e) => (
            <Pressable key={e.id} onPress={() => setOpen(open === e.id ? null : e.id)}>
              <Card style={{ gap: S.xs }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Row style={{ flex: 1 }}>
                    <Ionicons name={e.fatal ? 'warning' : 'bug-outline'} size={16} color={e.fatal ? C.live : C.muted} />
                    <T style={{ fontWeight: '700', flex: 1 }} numberOfLines={open === e.id ? undefined : 2}>
                      {e.message}
                    </T>
                  </Row>
                </Row>
                <T variant="small" style={{ color: C.faint }}>
                  {new Date(e.created_at).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} ·{' '}
                  {e.who} · {e.screen ?? '?'} · {e.platform ?? '?'} · v{e.app_version ?? '?'}
                </T>
                {open === e.id && !!e.stack && (
                  <View style={{ backgroundColor: 'rgba(0,0,0,0.35)', borderRadius: R.sm, padding: S.sm }}>
                    <Text selectable style={{ color: C.muted, fontSize: 10, fontFamily: 'Menlo' }}>
                      {e.stack}
                    </Text>
                  </View>
                )}
              </Card>
            </Pressable>
          ))}
          <Button title="Tout effacer" icon="trash-outline" variant="danger" onPress={clear} />
        </>
      )}
    </Screen>
  );
}

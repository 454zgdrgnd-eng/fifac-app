import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Button, Card, Empty, Loading, Row, Screen, T } from '@/components/ui';
import { Face } from '@/components/face';
import { C, S } from '@/constants/theme';
import { confirm, toast, useAdminGuard } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { getArchived } from '@/lib/archive';
import { backend } from '@/lib/backend';
import { getCareers, type Career } from '@/lib/career';
import { accountsToLink, getSkipped, setSkipped as saveSkipped } from '@/lib/palmares-match';

/**
 * Espace président : les joueurs qui ont un compte mais pas encore leur palmarès d'avant l'app.
 * Pour chacun, l'appli propose le joueur de l'historique qui a le nom le plus proche : le Président valide d'un geste.
 */
export default function Relier() {
  const ok = useAdminGuard();
  const { data, reload } = useLoad(async () => {
    const [careers, archived] = await Promise.all([getCareers(), getArchived().catch(() => new Set<string>())]);
    return { careers, archived };
  });
  const [skipped, setSkipped] = useState<string[] | null>(null);
  useEffect(() => {
    getSkipped().then(setSkipped);
  }, []);

  if (!ok || !data || !skipped) return <Loading />;

  // D'abord ceux pour qui l'appli a trouvé quelqu'un
  const todo = accountsToLink(data.careers, data.archived, skipped);

  const link = (c: Career, h: Career) =>
    confirm(
      `Relier ${c.cardName} à « ${h.cardName} » ?`,
      `Son palmarès d'avant l'app (${h.matches} matchs, ${h.goals} buts, ${h.titles.length} titre${h.titles.length > 1 ? 's' : ''}) rejoindra son compte.`,
      async () => {
        try {
          await backend.update('profiles', c.profile.id, { player_key: h.profile.id.slice(2) });
          toast('Palmarès relié ✅', `${c.cardName} retrouve tout son historique.`);
          reload();
        } catch (e) {
          toast('Erreur', e instanceof Error ? e.message : String(e));
        }
      },
    );

  const skip = (c: Career) =>
    confirm(
      'Nouveau joueur ?',
      `${c.cardName} n'a pas de palmarès d'avant l'app. Il ne sera plus proposé ici (tu pourras toujours le relier depuis sa fiche).`,
      () => {
        const next = [...skipped, c.profile.id];
        setSkipped(next);
        saveSkipped(next);
      },
    );

  return (
    <Screen>
      <T style={{ color: C.muted }}>
        Ces joueurs ont un compte, mais leur palmarès d&apos;avant l&apos;app n&apos;y est pas encore. Quand l&apos;appli trouve un nom
        proche dans l&apos;historique, tu n&apos;as plus qu&apos;à valider.
      </T>
      {!todo.length && <Empty icon="checkmark-circle-outline" title="Tout le monde est relié 👌" text="Aucun compte en attente." />}
      {todo.map(({ c, guess }) => (
        <Card key={c.profile.id} style={{ gap: S.md }}>
          <Row style={{ gap: S.md }}>
            <Face name={c.cardName} id={c.profile.id} size={40} />
            <View style={{ flex: 1 }}>
              <T style={{ fontWeight: '800' }}>{c.cardName}</T>
              {!!c.realName && c.realName !== c.cardName && (
                <T variant="small" style={{ color: C.muted }}>
                  Inscrit sous « {c.realName} »
                </T>
              )}
            </View>
          </Row>
          {guess ? (
            <>
              <View style={{ gap: 2 }}>
                <T variant="small" style={{ color: C.muted }}>
                  Dans l&apos;historique, c&apos;est sûrement :
                </T>
                <T style={{ fontWeight: '800', color: C.gold }}>
                  {guess.cardName} · {guess.matches} matchs · {guess.titles.length} titre{guess.titles.length > 1 ? 's' : ''}
                </T>
              </View>
              <Button title={`Oui, relier à ${guess.cardName}`} icon="link" onPress={() => link(c, guess)} />
            </>
          ) : (
            <T variant="small" style={{ color: C.muted }}>
              Aucun nom proche trouvé dans l&apos;historique.
            </T>
          )}
          <Row style={{ gap: S.sm }}>
            <View style={{ flex: 1 }}>
              <Button title="Autre nom" variant="ghost" onPress={() => router.push(`/admin/carte/${c.profile.id}`)} />
            </View>
            <View style={{ flex: 1 }}>
              <Button title="Nouveau joueur" variant="ghost" onPress={() => skip(c)} />
            </View>
          </Row>
        </Card>
      ))}
    </Screen>
  );
}

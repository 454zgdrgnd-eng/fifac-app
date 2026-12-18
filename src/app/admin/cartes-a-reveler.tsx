import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AfterFiveSteps } from '@/components/after-five-steps';
import { boostStats, FutCard } from '@/components/fut-card';
import { Button, Card, Empty, Loading, Row, Screen, T } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { confirm, toast, useAdminGuard } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { getCareers, type Career } from '@/lib/career';
import { CARD_KINDS, cardRating, type EarnedCard } from '@/lib/cards';
import { clearRevealPhoto, ignoreCard, revealCard, setRevealPhoto } from '@/lib/reveals';

type Pending = { c: Career; card: EarnedCard };

/**
 * Président : les cartes préparées automatiquement (TOTW, joueur du mois, titres, récompenses, sélection, saison).
 * Pour chacune : une photo propre si besoin, puis « Révéler » (le joueur reçoit sa notif) ou « Ignorer ».
 */
export default function CartesAReveler() {
  const ok = useAdminGuard();
  const { five } = useLocalSearchParams<{ five?: string }>();
  const { data, reload } = useLoad(getCareers);
  const [busy, setBusy] = useState<string | null>(null);
  if (!ok || !data) return <Loading />;

  const pending: Pending[] = data
    .flatMap((c) => c.pendingCards.map((card) => ({ c, card })))
    .sort((a, b) => b.card.at.localeCompare(a.card.at) || CARD_KINDS[a.card.kind].sort - CARD_KINDS[b.card.kind].sort);

  const run = async (id: string, fn: () => Promise<unknown>, done?: string) => {
    setBusy(id);
    try {
      await fn();
      if (done) toast(done);
      reload();
    } catch (e) {
      toast('Oups', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  const revealAll = () =>
    confirm(`Révéler les ${pending.length} cartes ?`, 'Chaque joueur reçoit sa notif « Nouvelle carte débloquée ».', async () => {
      setBusy('all');
      try {
        for (const p of pending) await revealCard(p.card.revealKey!);
        toast('Cartes révélées 🃏');
        reload();
      } finally {
        setBusy(null);
      }
    });

  return (
    <Screen>
      {!!five && <AfterFiveSteps step={3} />}
      {!pending.length ? (
        <>
          <Empty icon="sparkles-outline" title="Aucune carte à révéler" text="Les prochaines arriveront ici après chaque publication." />
          {!!five && <Button title="Terminé" icon="checkmark" onPress={() => router.replace('/admin')} />}
        </>
      ) : (
        <>
          <T variant="small" style={{ color: C.muted }}>
            Ajoute une photo si tu veux (elle sera détourée), puis révèle. Le joueur reçoit une notif sans savoir laquelle 👀
          </T>
          {pending.length > 1 && (
            <Button title={`Tout révéler (${pending.length})`} icon="sparkles" onPress={revealAll} loading={busy === 'all'} />
          )}
          {pending.map(({ c, card }) => {
            const id = card.revealKey!;
            const r = cardRating(c.rating, card.kind);
            const own = !!card.photo && /\.png($|\?)/i.test(card.photo);
            return (
              <Card key={id} style={{ gap: S.sm }}>
                <Row style={{ gap: S.md, alignItems: 'flex-start' }}>
                  <FutCard
                    width={130}
                    name={c.cardName}
                    rating={r}
                    position={c.profile.position}
                    photo={own ? card.photo : c.photo}
                    stats={boostStats(c.stats, c.rating, r)}
                    special={{ kind: card.kind, period: card.period, custom: card.custom }}
                  />
                  <View style={{ flex: 1, gap: 4 }}>
                    <T style={{ fontWeight: '800' }}>{c.cardName}</T>
                    <T variant="small" style={{ color: C.gold }}>
                      {CARD_KINDS[card.kind].name}
                    </T>
                    <T variant="small" style={{ color: C.muted }}>
                      {card.period}
                    </T>
                    <T variant="small" style={{ color: C.muted }}>
                      {own ? 'Photo propre à cette carte' : c.photo ? 'Photo de sa carte de base' : 'Pas encore de photo'}
                    </T>
                  </View>
                </Row>
                <Row style={{ gap: S.sm }}>
                  <View style={{ flex: 1 }}>
                    <Button
                      title="Photo"
                      icon="camera-outline"
                      variant="ghost"
                      onPress={() => run(id, () => setRevealPhoto(id))}
                      loading={busy === id}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Button title="Révéler" icon="sparkles" onPress={() => run(id, () => revealCard(id), 'Carte révélée 🃏')} />
                  </View>
                </Row>
                <Row style={{ justifyContent: 'space-between' }}>
                  {own ? (
                    <T variant="small" style={{ color: C.muted }} onPress={() => run(id, () => clearRevealPhoto(id))}>
                      Retirer la photo
                    </T>
                  ) : (
                    <View />
                  )}
                  <T
                    variant="small"
                    style={{ color: C.live }}
                    onPress={() =>
                      confirm(
                        'Ignorer cette carte ?',
                        `${CARD_KINDS[card.kind].name} · ${card.period} : ${c.cardName} ne la recevra pas.`,
                        () => run(id, () => ignoreCard(id)),
                      )
                    }>
                    Ignorer
                  </T>
                </Row>
              </Card>
            );
          })}
        </>
      )}
    </Screen>
  );
}

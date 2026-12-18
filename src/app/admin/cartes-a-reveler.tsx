import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AfterFiveSteps } from '@/components/after-five-steps';
import { CardValuesEditor, fromValues, toValues } from '@/components/card-values';
import { CareerCard } from '@/components/fut-card';
import { Button, Card, Empty, Field, Loading, Row, Screen, T } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { confirm, toast, useAdminGuard } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { clearEarnedPhoto, removeEarned, revealEarned, saveEarnedValues, setEarnedPhoto } from '@/lib/card-admin';
import { getCareers, type Career } from '@/lib/career';
import { boostStats, CARD_KINDS, KIND_ORDER, type EarnedCard } from '@/lib/cards';

type Pending = { c: Career; card: EarnedCard };

/**
 * Président : les cartes en attente. Préparées toutes seules (TOTW, joueur et gardien du mois, Première sélection)
 * ou données à la main. Pour chacune : la note et les stats de cette version, une photo si besoin,
 * puis « Révéler » (le joueur reçoit sa notif et ouvre son pack) ou « Retirer ».
 */
export default function CartesAReveler() {
  const ok = useAdminGuard();
  const { five } = useLocalSearchParams<{ five?: string }>();
  const { data, reload } = useLoad(getCareers);
  const [busy, setBusy] = useState(false);
  if (!ok || !data) return <Loading />;

  const pending: Pending[] = data
    .flatMap((c) => c.pendingCards.map((card) => ({ c, card })))
    .sort((a, b) => KIND_ORDER.indexOf(a.card.kind) - KIND_ORDER.indexOf(b.card.kind) || b.card.at.localeCompare(a.card.at));

  const revealAll = () =>
    confirm(`Révéler les ${pending.length} cartes ?`, 'Chaque joueur reçoit sa notif « Nouvelle carte débloquée ».', async () => {
      setBusy(true);
      try {
        for (const p of pending) await revealEarned(p.card);
        toast('Cartes révélées 🃏');
        reload();
      } catch (e) {
        toast('Oups', e instanceof Error ? e.message : String(e));
      } finally {
        setBusy(false);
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
            Règle la note de chaque version si tu veux (sinon : celle de sa carte or), ajoute une photo, puis révèle. Le joueur reçoit une
            notif sans savoir laquelle 👀
          </T>
          {pending.length > 1 && <Button title={`Tout révéler (${pending.length})`} icon="sparkles" onPress={revealAll} loading={busy} />}
          {pending.map(({ c, card }) => (
            <PendingItem key={card.uid} c={c} card={card} reload={reload} />
          ))}
        </>
      )}
    </Screen>
  );
}

function PendingItem({ c, card, reload }: { c: Career; card: EarnedCard; reload: () => void }) {
  const info = CARD_KINDS[card.kind];
  const startRating = card.rating ?? c.rating;
  const [values, setValues] = useState(() => toValues(startRating, card.stats ?? boostStats(c.stats, c.rating, startRating)));
  const [period, setPeriod] = useState(card.period ?? '');
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const v = fromValues(values);
  const preview: EarnedCard = { ...card, rating: v.rating ?? startRating, stats: v.stats, period: info.monthly ? period || null : null };
  const own = !!card.photo && /\.png($|\?)/i.test(card.photo);

  const run = async (fn: () => Promise<unknown>, done?: string) => {
    setBusy(true);
    try {
      await fn();
      if (done) toast(done);
      reload();
    } catch (e) {
      toast('Oups', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  const save = () => saveEarnedValues(card, v.rating, v.stats, card.source === 'manual' && info.monthly ? period : undefined);

  return (
    <Card style={{ gap: S.sm }}>
      <Row style={{ gap: S.md, alignItems: 'flex-start' }}>
        <CareerCard c={c} card={preview} width={130} />
        <View style={{ flex: 1, gap: 4 }}>
          <T style={{ fontWeight: '800' }}>{c.cardName}</T>
          <T variant="small" style={{ color: C.gold }}>
            {info.name} · {preview.rating}
          </T>
          {card.label !== info.name && (
            <T variant="small" style={{ color: C.muted }}>
              {card.label}
            </T>
          )}
          <T variant="small" style={{ color: C.muted }}>
            {own ? 'Photo propre à cette carte' : c.photo ? 'Photo de sa carte or' : 'Pas encore de photo'}
          </T>
          <T variant="small" style={{ color: C.gold, fontWeight: '800' }} onPress={() => setEditing(!editing)}>
            {editing ? 'Fermer' : 'Modifier note et stats'}
          </T>
        </View>
      </Row>
      {editing && (
        <View style={{ gap: S.sm }}>
          {card.source === 'manual' && info.monthly && <Field label="Mois sur la carte" value={period} onChangeText={setPeriod} />}
          <CardValuesEditor value={values} onChange={setValues} position={c.position} kind={card.kind} />
          <Button title="Enregistrer" variant="ghost" icon="checkmark" loading={busy} onPress={() => run(save, 'Enregistré ✅')} />
        </View>
      )}
      <Row style={{ gap: S.sm }}>
        <View style={{ flex: 1 }}>
          <Button title="Photo" icon="camera-outline" variant="ghost" onPress={() => run(() => setEarnedPhoto(card))} loading={busy} />
        </View>
        <View style={{ flex: 1 }}>
          <Button
            title="Révéler"
            icon="sparkles"
            loading={busy}
            onPress={() =>
              run(async () => {
                await save();
                await revealEarned(card);
              }, 'Carte révélée 🃏')
            }
          />
        </View>
      </Row>
      <Row style={{ justifyContent: 'space-between' }}>
        {own ? (
          <T variant="small" style={{ color: C.muted }} onPress={() => run(() => clearEarnedPhoto(card))}>
            Retirer la photo
          </T>
        ) : (
          <View />
        )}
        <T
          variant="small"
          style={{ color: C.live }}
          onPress={() =>
            confirm('Retirer cette carte ?', `${info.name} · ${card.label} : ${c.cardName} ne la recevra pas.`, () =>
              run(() => removeEarned(card)),
            )
          }>
          Retirer
        </T>
      </Row>
    </Card>
  );
}

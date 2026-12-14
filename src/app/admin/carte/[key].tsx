import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { FutCard, KEEPER_STAT_LABELS, STAT_LABELS } from '@/components/fut-card';
import { Button, Card, Field, Loading, Row, Screen, T } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { confirm, toast, useAdminGuard } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { backend } from '@/lib/backend';
import { getCareers, type Career } from '@/lib/career';
import { removeCardPhoto, setCardName, setCardPhoto, setCardStats } from '@/lib/player-photo';

const clamp = (v: string) => {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? Math.max(1, Math.min(99, n)) : null;
};

/** Espace président : régler la carte ordinaire d'un joueur (photo, note, stats) et voir ses cartes spéciales. */
export default function AdminCarte() {
  const ok = useAdminGuard();
  const { key } = useLocalSearchParams<{ key: string }>();
  const { data, reload } = useLoad(getCareers);
  const c = data?.find((x) => x.profile.id === key);
  if (!ok || !data || !c) return <Loading />;
  return <Editor key={c.profile.id} c={c} reload={reload} />;
}

function Editor({ c, reload }: { c: Career; reload: () => void }) {
  const [rating, setRating] = useState(String(c.rating));
  const [cardName, setCardNameText] = useState(c.cardName);
  const [stats, setStats] = useState<string[]>((c.stats ?? [0, 0, 0, 0, 0, 0]).map((n) => (n ? String(n) : '')));

  const labels = c.profile.position === 'Gardien' ? KEEPER_STAT_LABELS : STAT_LABELS;
  const nums = stats.map(clamp);
  const fullStats = nums.every((n) => n !== null) ? (nums as number[]) : null;
  const previewRating = clamp(rating) ?? c.rating;

  const save = async () => {
    try {
      await setCardStats(c.profile.id, clamp(rating), fullStats);
      await setCardName(c.profile.id, cardName);
      toast('Carte enregistrée', `${cardName.trim() || c.cardName} : ${previewRating}`);
      reload();
    } catch (e) {
      toast('Erreur', e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: c.cardName }} />
      <FutCard
        name={cardName.trim() || c.cardName}
        rating={previewRating}
        position={c.profile.position}
        photo={c.photo}
        stats={fullStats}
        onPhoto={async () => {
          try {
            if (await setCardPhoto(c.profile.id)) reload();
          } catch (e) {
            toast('Photo', e instanceof Error ? e.message : String(e));
          }
        }}
      />
      <Card style={{ gap: S.md }}>
        <T variant="label">Carte ordinaire</T>
        <Field
          label="Prénom et nom sur la carte"
          value={cardName}
          onChangeText={setCardNameText}
          placeholder={c.cardName}
          autoCapitalize="words"
        />
        <Field label="Note (1 à 99)" value={rating} onChangeText={setRating} keyboardType="number-pad" maxLength={2} />
        <T variant="small" style={{ color: C.muted }}>
          Stats (toutes ou aucune)
        </T>
        <Row style={{ flexWrap: 'wrap', gap: S.sm }}>
          {labels.map((l, i) => (
            <View key={l} style={{ width: '30%' }}>
              <Field
                label={l}
                value={stats[i]}
                onChangeText={(v) => setStats((s) => s.map((x, j) => (j === i ? v : x)))}
                keyboardType="number-pad"
                maxLength={2}
              />
            </View>
          ))}
        </Row>
        <Button title="Enregistrer la carte" icon="checkmark" onPress={save} />
        {!!c.photo && (
          <Button
            title="Retirer la photo"
            icon="trash-outline"
            variant="danger"
            onPress={() =>
              confirm('Retirer la photo ?', 'La carte reprend les initiales du joueur.', async () => {
                await removeCardPhoto(c.profile.id);
                reload();
              })
            }
          />
        )}
      </Card>

      <Card style={{ gap: S.sm }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <T variant="label">Cartes spéciales · {c.specials.length}</T>
          <Text style={{ color: C.gold, fontSize: 13 }} onPress={() => router.push('/admin/cartes-speciales')}>
            Donner une carte
          </Text>
        </Row>
        {!c.specials.length && (
          <T variant="small" style={{ color: C.muted }}>
            Aucune pour l&apos;instant.
          </T>
        )}
        {c.specials.map((s) => (
          <Row key={s.id} style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <T style={{ fontWeight: '700' }}>
                {s.type?.name ?? 'Carte'} · {s.rating}
              </T>
              <T variant="small" style={{ color: C.muted }}>
                {s.period}
              </T>
            </View>
            <Text
              style={{ color: C.live, fontSize: 13 }}
              onPress={() =>
                confirm('Retirer cette carte ?', `${s.type?.name ?? 'Carte'} · ${s.period}`, async () => {
                  await backend.remove('special_cards', s.id);
                  reload();
                })
              }>
              Retirer
            </Text>
          </Row>
        ))}
      </Card>
    </Screen>
  );
}

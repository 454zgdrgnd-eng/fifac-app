import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { CardValuesEditor, fromValues, toValues, type CardValues } from '@/components/card-values';
import { CareerCard } from '@/components/fut-card';
import { Button, Card, Field, Loading, Row, Screen, T } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { confirm, toast, useAdminGuard } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { getArchived } from '@/lib/archive';
import { giveCards, removeEarned } from '@/lib/card-admin';
import { getCareers, nickOf, type Career } from '@/lib/career';
import { CARD_KINDS, type CardKind, type EarnedCard } from '@/lib/cards';
import { success, tap } from '@/lib/haptics';
import { monthLabel } from '@/lib/player-photo';

/**
 * Donner une carte : on coche un ou plusieurs joueurs (le GOAT : un seul).
 * Chaque carte a sa propre note et ses stats, reprises de la carte or et modifiables.
 */
export default function DonnerCarte() {
  const ok = useAdminGuard();
  const { type } = useLocalSearchParams<{ type: string }>();
  const kind = type as CardKind;
  const info = CARD_KINDS[kind];
  const { data: all, reload } = useLoad(() => Promise.all([getCareers(), getArchived(true)]));
  const [period, setPeriod] = useState(() => monthLabel(new Date().toISOString().slice(0, 7)));
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<Record<string, CardValues>>({});
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!ok || !all || !info) return <Loading />;
  // Les joueurs archivés (anciens) ne sont pas proposés ; leurs cartes déjà données restent visibles plus bas
  const [careers, archivedIds] = all;
  const data = careers.filter((c) => !archivedIds.has(c.profile.id));

  const single = kind === 'goat';
  const n = q.trim().toLowerCase();
  const hay = (c: Career) => `${c.cardName} ${c.profile.pseudo} ${c.realName ?? ''}`.toLowerCase();
  const list = data
    .filter((c) => c.profile.id in picked || (!!n && hay(c).includes(n)) || !n)
    .sort((a, b) => Number(!(a.profile.id in picked)) - Number(!(b.profile.id in picked)) || a.cardName.localeCompare(b.cardName, 'fr'));
  const chosen = data.filter((c) => c.profile.id in picked);
  const first = chosen[0];

  const toggle = (c: Career) => {
    tap();
    setPicked((p) => {
      if (c.profile.id in p) {
        const next = { ...p };
        delete next[c.profile.id];
        return next;
      }
      const v = toValues(c.rating, c.stats);
      return single ? { [c.profile.id]: v } : { ...p, [c.profile.id]: v };
    });
    setOpen(c.profile.id);
  };

  const give = async () => {
    if (!chosen.length) return;
    setBusy(true);
    try {
      await giveCards(
        kind,
        chosen.map((c) => {
          const v = fromValues(picked[c.profile.id]);
          return { key: c.profile.id, name: c.cardName, rating: v.rating ?? c.rating, stats: v.stats };
        }),
        info.monthly ? period : null,
      );
      success();
      toast('Cartes prêtes 🃏', `${chosen.length} carte${chosen.length > 1 ? 's' : ''} ${info.name} à révéler`);
      setPicked({});
      router.push('/admin/cartes-a-reveler');
    } catch (e) {
      toast('Erreur', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  // Cartes de ce type déjà données (à la main)
  const given: { c: Career; card: EarnedCard }[] = careers.flatMap((c) =>
    [...c.pendingCards, ...c.allCards].filter((x) => x.kind === kind && x.source === 'manual').map((card) => ({ c, card })),
  );
  const preview = first ? fromValues(picked[first.profile.id]) : null;

  return (
    <Screen>
      <Stack.Screen options={{ title: info.name }} />
      {first && preview && (
        <View style={{ alignItems: 'center' }}>
          <CareerCard
            c={first}
            width={200}
            card={{
              uid: 'apercu',
              kind,
              period: info.monthly ? period : null,
              label: '',
              at: new Date().toISOString(),
              revealedAt: null,
              rating: preview.rating ?? first.rating,
              stats: preview.stats,
              status: 'pending',
              source: 'manual',
              season: null,
            }}
          />
        </View>
      )}
      <Card style={{ gap: S.md }}>
        {info.monthly && <Field label="Mois sur la carte" value={period} onChangeText={setPeriod} placeholder="Décembre 2026" />}
        {single && (
          <T variant="small" style={{ color: C.gold }}>
            Une seule personne peut être GOAT : à la révélation, l&apos;ancien GOAT perd la carte (elle reste dans la Collection).
          </T>
        )}
        <Field label="" toTop value={q} onChangeText={setQ} placeholder="Rechercher un joueur" autoCapitalize="none" />
        <T variant="small" style={{ color: C.muted }}>
          Coche {single ? 'le joueur' : 'les joueurs'}. Note et stats reprises de leur carte or : touche un joueur coché pour les changer.
        </T>
      </Card>

      <Card style={{ gap: 2, paddingVertical: S.sm }}>
        {list.map((c) => {
          const on = c.profile.id in picked;
          const v = picked[c.profile.id];
          return (
            <View key={c.profile.id}>
              <Pressable onPress={() => (on ? setOpen(open === c.profile.id ? null : c.profile.id) : toggle(c))} style={styles.row}>
                <Pressable onPress={() => toggle(c)} hitSlop={8}>
                  <Ionicons name={on ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={on ? C.gold : C.faint} />
                </Pressable>
                <Avatar name={c.cardName} url={c.photo} size={32} />
                <Text style={[styles.name, on && { color: C.gold }]} numberOfLines={1}>
                  {c.cardName}
                  {!!nickOf(c) && <Text style={styles.nick}> · {nickOf(c)}</Text>}
                </Text>
                <Text style={[styles.note, on && { color: C.gold }]}>{on ? (fromValues(v).rating ?? c.rating) : c.rating}</Text>
              </Pressable>
              {on && open === c.profile.id && (
                <View style={styles.editor}>
                  <CardValuesEditor
                    value={v}
                    onChange={(nv) => setPicked((p) => ({ ...p, [c.profile.id]: nv }))}
                    position={c.position}
                    kind={kind}
                    ratingLabel={`Note de la carte ${info.short} (carte or : ${c.rating})`}
                  />
                </View>
              )}
            </View>
          );
        })}
      </Card>

      <Button
        title={chosen.length ? `Préparer ${chosen.length} carte${chosen.length > 1 ? 's' : ''}` : 'Coche des joueurs'}
        icon="gift-outline"
        onPress={give}
        loading={busy}
        disabled={!chosen.length || (!!info.monthly && !period.trim())}
      />

      {given.length > 0 && (
        <Card style={{ gap: 6 }}>
          <T variant="label">Déjà données · {given.length}</T>
          {given.map(({ c, card }) => (
            <Row key={card.uid} style={{ justifyContent: 'space-between' }}>
              <T style={{ flex: 1 }}>
                {c.cardName} · <Text style={{ color: C.gold, fontWeight: '900' }}>{card.rating ?? c.rating}</Text>
                <Text style={{ color: C.muted }}>
                  {card.status === 'pending' ? ' · à révéler' : card.endedAt ? ' · ancienne' : ''}
                  {card.period ? ` · ${card.period}` : ''}
                </Text>
              </T>
              <Text
                style={{ color: C.live, fontSize: 13 }}
                onPress={() =>
                  confirm('Retirer cette carte ?', `${info.name} de ${c.cardName}`, async () => {
                    await removeEarned(card);
                    reload();
                  })
                }>
                Retirer
              </Text>
            </Row>
          ))}
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  nick: { color: C.muted, fontWeight: '500', fontSize: 13 },
  row: { flexDirection: 'row', alignItems: 'center', gap: S.sm, paddingVertical: 6 },
  name: { flex: 1, color: C.text, fontSize: 15, fontWeight: '600' },
  note: { color: C.faint, fontWeight: '900', width: 36, textAlign: 'center', fontSize: 16 },
  editor: { paddingLeft: 30, paddingBottom: S.md },
});

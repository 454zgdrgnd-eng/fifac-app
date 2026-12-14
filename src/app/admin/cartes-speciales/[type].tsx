import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Button, Card, Field, Loading, Row, Screen, T } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { confirm, toast, useAdminGuard } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { backend } from '@/lib/backend';
import { getCareers, nickOf, type Career } from '@/lib/career';
import { success, tap } from '@/lib/haptics';
import type { CardType, SpecialCard } from '@/lib/types';

/** Donner une carte spéciale : la période, les joueurs cochés, et la note de chacun. */
export default function DonnerCarte() {
  const ok = useAdminGuard();
  const { type } = useLocalSearchParams<{ type: string }>();
  const { data, reload } = useLoad(async () => {
    const [types, cards, careers] = await Promise.all([
      backend.list<CardType>('card_types'),
      backend.list<SpecialCard>('special_cards', { order: { column: 'created_at', ascending: false } }),
      getCareers(),
    ]);
    return { t: types.find((x) => x.id === type) ?? null, cards: cards.filter((c) => c.type_id === type), careers };
  }, [type]);
  const [period, setPeriod] = useState('');
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<Record<string, string>>({}); // clé joueur -> note
  const [busy, setBusy] = useState(false);
  if (!ok || !data) return <Loading />;
  const t = data.t;
  if (!t) return <Loading />;

  const n = q.trim().toLowerCase();
  const hay = (c: Career) => `${c.cardName} ${c.profile.pseudo} ${c.realName ?? ''}`.toLowerCase();
  const list = data.careers
    .filter((c) => !n || hay(c).includes(n))
    .sort((a, b) => Number(!(a.profile.id in picked)) - Number(!(b.profile.id in picked)) || a.cardName.localeCompare(b.cardName, 'fr'));
  const count = Object.keys(picked).length;

  const toggle = (key: string, rating: number) => {
    tap();
    setPicked((p) => {
      const next = { ...p };
      if (key in next) delete next[key];
      else next[key] = String(Math.min(99, rating + 2));
      return next;
    });
  };

  const give = async () => {
    if (!period.trim() || !count) return;
    setBusy(true);
    try {
      for (const [key, r] of Object.entries(picked)) {
        const c = data.careers.find((x) => x.profile.id === key);
        const rating = Math.max(1, Math.min(99, parseInt(r, 10) || c?.rating || 60));
        await backend.insert('special_cards', {
          type_id: t.id,
          player_key: key,
          player_name: c?.cardName ?? key,
          period: period.trim(),
          rating,
          photo_url: null,
          created_at: new Date().toISOString(),
        });
      }
      success();
      toast('Cartes données', `${count} carte${count > 1 ? 's' : ''} « ${t.name} » · ${period.trim()}`);
      setPicked({});
      reload();
    } catch (e) {
      toast('Erreur', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const periods = [...new Set(data.cards.map((c) => c.period))];

  return (
    <Screen>
      <Stack.Screen options={{ title: t.name }} />
      <Card style={{ gap: S.md }}>
        <Field label="Période" value={period} onChangeText={setPeriod} placeholder="Ex. Semaine du 10 déc., Novembre 2026, CDM 6" />
        <Field label="" value={q} onChangeText={setQ} placeholder="Rechercher un joueur" autoCapitalize="none" />
        <T variant="small" style={{ color: C.muted }}>
          Coche les joueurs. La note proposée est leur note +2 : tu peux la changer.
        </T>
      </Card>

      <Card style={{ gap: 2, paddingVertical: S.sm }}>
        {list.map((c) => {
          const on = c.profile.id in picked;
          return (
            <Pressable key={c.profile.id} onPress={() => toggle(c.profile.id, c.rating)} style={styles.row}>
              <Ionicons name={on ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={on ? C.gold : C.faint} />
              <Avatar name={c.cardName} url={c.photo} size={32} />
              <Text style={[styles.name, on && { color: C.gold }]} numberOfLines={1}>
                {c.cardName}
                {!!nickOf(c) && <Text style={styles.nick}> · {nickOf(c)}</Text>}
              </Text>
              {on ? (
                <TextInput
                  value={picked[c.profile.id]}
                  onChangeText={(v) => setPicked((p) => ({ ...p, [c.profile.id]: v }))}
                  keyboardType="number-pad"
                  maxLength={2}
                  style={styles.note}
                />
              ) : (
                <Text style={styles.base}>{c.rating}</Text>
              )}
            </Pressable>
          );
        })}
      </Card>

      <Button
        title={count ? `Donner ${count} carte${count > 1 ? 's' : ''}` : 'Coche des joueurs'}
        icon="gift-outline"
        onPress={give}
        loading={busy}
        disabled={!count || !period.trim()}
      />

      {periods.map((p) => (
        <Card key={p} style={{ gap: 6 }}>
          <T variant="label">{p}</T>
          {data.cards
            .filter((c) => c.period === p)
            .map((c) => (
              <Row key={c.id} style={{ justifyContent: 'space-between' }}>
                <T>
                  {c.player_name} · <Text style={{ color: C.gold, fontWeight: '900' }}>{c.rating}</Text>
                </T>
                <Text
                  style={{ color: C.live, fontSize: 13 }}
                  onPress={() =>
                    confirm('Retirer cette carte ?', `${c.player_name} · ${p}`, async () => {
                      await backend.remove('special_cards', c.id);
                      reload();
                    })
                  }>
                  Retirer
                </Text>
              </Row>
            ))}
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  nick: { color: C.muted, fontWeight: '500', fontSize: 13 },
  row: { flexDirection: 'row', alignItems: 'center', gap: S.sm, paddingVertical: 6 },
  name: { flex: 1, color: C.text, fontSize: 15, fontWeight: '600' },
  base: { color: C.faint, fontWeight: '800', width: 44, textAlign: 'center' },
  note: {
    width: 44,
    height: 34,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: C.gold,
    color: C.gold,
    fontWeight: '900',
    textAlign: 'center',
    fontSize: 16,
  },
});

import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button, Card, Field, ListGroup, ListRow, Loading, Row, Screen, T, type IconName } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { toast, useAdminGuard } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { backend } from '@/lib/backend';
import type { CardType, SpecialCard } from '@/lib/types';

const ICONS: IconName[] = [
  'people',
  'star',
  'hand-left',
  'trophy',
  'flame',
  'shield',
  'flash',
  'ribbon',
  'medal',
  'moon',
  'heart',
  'football',
];
const COLORS = ['#0F5132', '#5B2C83', '#0B4EA2', '#8A1C1C', '#B8860B', '#0E7490', '#9D174D', '#111111'];

/** Espace président : les types de cartes spéciales (façon FUT). On en touche un pour le donner à des joueurs. */
export default function CartesSpeciales() {
  const ok = useAdminGuard();
  const { data, reload } = useLoad(async () => {
    const [types, cards] = await Promise.all([
      backend.list<CardType>('card_types', { order: { column: 'sort' } }),
      backend.list<SpecialCard>('special_cards'),
    ]);
    return { types, cards };
  });
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [icon, setIcon] = useState<IconName>('star');
  const [color, setColor] = useState(COLORS[0]);
  if (!ok || !data) return <Loading />;

  const create = async () => {
    const n = name.trim();
    if (n.length < 2) return;
    const id = n
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
    if (data.types.some((t) => t.id === id)) return toast('Déjà là', 'Un type porte déjà ce nom.');
    try {
      await backend.upsert('card_types', { id, name: n, icon, color, sort: data.types.length + 1 });
      setCreating(false);
      setName('');
      reload();
    } catch (e) {
      toast('Erreur', e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <Screen>
      <T variant="small" style={{ color: C.muted }}>
        Choisis la carte à donner, puis coche les joueurs : tu peux en donner à plusieurs d&apos;un coup (toute l&apos;équipe de la semaine, par exemple).
      </T>
      <ListGroup>
        {data.types.map((t) => (
          <ListRow
            key={t.id}
            icon={t.icon as IconName}
            iconBg={t.color}
            iconColor="#F6E3A1"
            title={t.name}
            value={`${data.cards.filter((c) => c.type_id === t.id).length} données`}
            onPress={() => router.push({ pathname: '/admin/cartes-speciales/[type]', params: { type: t.id } })}
          />
        ))}
      </ListGroup>

      {creating ? (
        <Card style={{ gap: S.md }}>
          <T variant="label">Nouveau type de carte</T>
          <Field label="Nom" value={name} onChangeText={setName} placeholder="Ex. Héros de la Copa" maxLength={30} />
          <T variant="small" style={{ color: C.muted }}>
            Icône
          </T>
          <Row style={{ flexWrap: 'wrap', gap: S.sm }}>
            {ICONS.map((i) => (
              <Pressable
                key={i}
                onPress={() => setIcon(i)}
                style={[styles.choice, icon === i && { borderColor: C.gold, backgroundColor: C.goldSoft }]}>
                <Ionicons name={i} size={20} color={icon === i ? C.gold : C.muted} />
              </Pressable>
            ))}
          </Row>
          <T variant="small" style={{ color: C.muted }}>
            Couleur de la carte
          </T>
          <Row style={{ flexWrap: 'wrap', gap: S.sm }}>
            {COLORS.map((c) => (
              <Pressable
                key={c}
                onPress={() => setColor(c)}
                style={[styles.swatch, { backgroundColor: c }, color === c && { borderColor: C.gold }]}
              />
            ))}
          </Row>
          <View style={{ flexDirection: 'row', gap: S.sm }}>
            <Button title="Annuler" variant="ghost" onPress={() => setCreating(false)} style={{ flex: 1 }} />
            <Button title="Créer" onPress={create} disabled={name.trim().length < 2} style={{ flex: 1 }} />
          </View>
        </Card>
      ) : (
        <Button title="Nouveau type de carte" icon="add" variant="ghost" onPress={() => setCreating(true)} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  choice: {
    width: 44,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatch: { width: 36, height: 36, borderRadius: 18, borderWidth: 3, borderColor: 'transparent' },
});

import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { C, R, S } from '@/constants/theme';
import { normName } from '@/lib/names';
import { Face } from './face';
import { T, useFocusToTop } from './ui';

export interface OddsItem {
  id: string;
  name: string;
  nick?: string | null;
  face?: boolean; // joueur : sa photo
}

/**
 * Président : les points de chaque joueur (ou équipe, ou réponse), comme une cote.
 * Un joueur très fort rapporte peu, un outsider rapporte beaucoup. Sans réglage : les points de base.
 */
export function OddsEditor({
  items,
  base,
  value,
  onChange,
}: {
  items: OddsItem[];
  base: number;
  value: Record<string, number>;
  onChange: (v: Record<string, number>) => void;
}) {
  const [q, setQ] = useState('');
  const [searchRef, onSearchFocus] = useFocusToTop();
  const set = (id: string, n: number) => {
    const v = Math.max(1, Math.min(100, n));
    const next = { ...value };
    if (v === base) delete next[id];
    else next[id] = v;
    onChange(next);
  };
  const nq = normName(q);
  const many = items.length > 12;
  const custom = items.filter((i) => value[i.id] != null);
  const list = items.filter((i) => !nq || normName(`${i.name} ${i.nick ?? ''}`).includes(nq));
  // Joueurs déjà réglés en premier, puis les autres
  const shown = [...list.filter((i) => value[i.id] != null), ...list.filter((i) => value[i.id] == null)].slice(0, many ? 40 : undefined);

  return (
    <View style={{ gap: S.sm }}>
      <T variant="small" style={{ color: C.muted }}>
        Par défaut, chaque bon choix rapporte {base} pts. Monte les points des outsiders et baisse ceux des favoris.
        {custom.length ? ` ${custom.length} réglé${custom.length > 1 ? 's' : ''}.` : ''}
      </T>
      {many && (
        <TextInput
          ref={searchRef}
          onFocus={onSearchFocus}
          value={q}
          onChangeText={setQ}
          placeholder="Chercher un joueur"
          placeholderTextColor={C.faint}
          style={styles.search}
          autoCorrect={false}
        />
      )}
      <View style={styles.list}>
        {shown.map((i) => {
          const v = value[i.id] ?? base;
          const set_ = value[i.id] != null;
          return (
            <View key={i.id} style={styles.row}>
              {i.face ? <Face name={i.name} id={i.id} size={30} /> : <Ionicons name="shield-outline" size={22} color={C.gold} />}
              <View style={{ flex: 1 }}>
                <T style={{ fontWeight: '700' }} numberOfLines={1}>
                  {i.name}
                </T>
                {!!i.nick && (
                  <T variant="small" style={{ color: C.faint }} numberOfLines={1}>
                    {i.nick}
                  </T>
                )}
              </View>
              <Pressable
                hitSlop={6}
                style={styles.step}
                onPress={() => set(i.id, v - 1)}
                accessibilityLabel={`Moins de points pour ${i.name}`}>
                <Ionicons name="remove" size={16} color={C.gold} />
              </Pressable>
              <Text style={[styles.num, set_ && { color: C.gold }]}>{v}</Text>
              <Pressable
                hitSlop={6}
                style={styles.step}
                onPress={() => set(i.id, v + 1)}
                accessibilityLabel={`Plus de points pour ${i.name}`}>
                <Ionicons name="add" size={16} color={C.gold} />
              </Pressable>
            </View>
          );
        })}
        {!shown.length && (
          <T style={{ color: C.muted, textAlign: 'center', padding: S.md }}>
            {items.length ? 'Aucun joueur trouvé' : 'Ajoute d’abord les choix possibles.'}
          </T>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  search: {
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: R.sm,
    paddingHorizontal: S.md,
    paddingVertical: 10,
    color: C.text,
    backgroundColor: C.cardAlt,
    fontSize: 16,
  },
  list: { borderRadius: R.sm, borderWidth: 1, borderColor: C.border, overflow: 'hidden', backgroundColor: C.card },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: S.sm,
    paddingHorizontal: S.md,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  step: { width: 30, height: 30, borderRadius: R.sm, backgroundColor: C.cardAlt, alignItems: 'center', justifyContent: 'center' },
  num: { color: C.text, fontSize: 17, fontWeight: '900', minWidth: 30, textAlign: 'center', fontVariant: ['tabular-nums'] },
});

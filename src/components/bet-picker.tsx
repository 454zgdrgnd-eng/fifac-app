import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { C, R, S } from '@/constants/theme';
import type { PlayerChoice } from '@/lib/bets';
import { normName } from '@/lib/names';
import { tap } from '@/lib/haptics';
import { Face } from './face';
import { Row, T } from './ui';

/**
 * Choisir ses réponses : des joueurs (recherche par nom, photo, prénom et nom) ou une équipe / une réponse.
 * `max` : nombre de choix à faire (null = autant qu'on veut, pour la réponse du président).
 */
export function BetPicker({
  players,
  options,
  value,
  onChange,
  max,
  pointsOf,
}: {
  players: PlayerChoice[] | null; // null : on choisit parmi `options`
  options: string[] | null;
  value: string[];
  onChange: (v: string[]) => void;
  max: number | null;
  /** Points que rapporte chaque choix (affichés à côté). */
  pointsOf?: (id: string) => number;
}) {
  const [q, setQ] = useState('');
  const toggle = (id: string) => {
    tap();
    if (value.includes(id)) return onChange(value.filter((x) => x !== id));
    if (max === 1) return onChange([id]);
    if (max != null && value.length >= max) return;
    onChange([...value, id]);
  };

  if (!players) {
    return (
      <View style={{ gap: S.sm }}>
        {(options ?? []).map((o) => {
          const on = value.includes(o);
          return (
            <Pressable key={o} onPress={() => toggle(o)} style={[styles.opt, on && styles.optOn]}>
              <Ionicons name={on ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={on ? C.gold : C.faint} />
              <Text style={[styles.optText, on && { color: C.gold, fontWeight: '800' }]}>{o}</Text>
              {!!pointsOf && <Text style={styles.pts}>+{pointsOf(o)} pts</Text>}
            </Pressable>
          );
        })}
      </View>
    );
  }

  const nq = normName(q);
  const chosen = value.map((id) => players.find((p) => p.id === id)).filter(Boolean) as PlayerChoice[];
  const list = players.filter((p) => !value.includes(p.id) && (!nq || normName(`${p.name} ${p.nick ?? ''}`).includes(nq)));

  return (
    <View style={{ gap: S.sm }}>
      {!!chosen.length && (
        <View style={styles.chosen}>
          {chosen.map((p) => (
            <Pressable key={p.id} onPress={() => toggle(p.id)} style={styles.chip}>
              <Face name={p.name} id={p.id} size={22} />
              <Text style={styles.chipText} numberOfLines={1}>
                {p.name}
                {pointsOf ? ` · +${pointsOf(p.id)}` : ''}
              </Text>
              <Ionicons name="close" size={14} color={C.bg} />
            </Pressable>
          ))}
        </View>
      )}
      <TextInput
        value={q}
        onChangeText={setQ}
        placeholder="Chercher un joueur"
        placeholderTextColor={C.faint}
        style={styles.search}
        autoCorrect={false}
      />
      <View style={styles.list}>
        {list.slice(0, 40).map((p) => (
          <Pressable key={p.id} onPress={() => toggle(p.id)} style={styles.row} disabled={max != null && max > 1 && value.length >= max}>
            <Face name={p.name} id={p.id} size={34} />
            <View style={{ flex: 1 }}>
              <T style={{ fontWeight: '700' }} numberOfLines={1}>
                {p.name}
              </T>
              {!!p.nick && (
                <T variant="small" style={{ color: C.faint }} numberOfLines={1}>
                  {p.nick}
                </T>
              )}
            </View>
            {!!pointsOf && <Text style={styles.pts}>+{pointsOf(p.id)} pts</Text>}
            <Ionicons name="add-circle-outline" size={22} color={max != null && max > 1 && value.length >= max ? C.faint : C.gold} />
          </Pressable>
        ))}
        {!list.length && (
          <Row style={{ justifyContent: 'center', padding: S.md }}>
            <T style={{ color: C.muted }}>Aucun joueur trouvé</T>
          </Row>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  opt: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: S.md,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: R.sm,
    padding: S.md,
    backgroundColor: C.card,
  },
  optOn: { borderColor: C.gold, backgroundColor: C.goldSoft },
  optText: { color: C.text, fontSize: 16, flex: 1 },
  pts: { color: C.gold, fontWeight: '900', fontSize: 13, fontVariant: ['tabular-nums'] },
  chosen: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: C.gold,
    borderRadius: R.pill,
    paddingLeft: 3,
    paddingRight: 10,
    paddingVertical: 3,
    maxWidth: '100%',
  },
  chipText: { color: C.bg, fontWeight: '800', fontSize: 13, flexShrink: 1 },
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
    gap: S.md,
    paddingHorizontal: S.md,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
});

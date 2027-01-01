import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { C, R, S } from '@/constants/theme';
import type { PlayerChoice } from '@/lib/bets';
import { normName } from '@/lib/names';
import { tap } from '@/lib/haptics';
import { Face } from './face';
import { Row, T, useFocusToTop } from './ui';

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
  const [searchRef, onSearchFocus] = useFocusToTop();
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
  const full = max != null && max > 1 && value.length >= max;
  const list = players.filter((p) => !nq || normName(`${p.name} ${p.nick ?? ''}`).includes(nq));
  const first = (n: string) => n.split(' ')[0];
  const rest = (n: string) => n.split(' ').slice(1).join(' ');

  return (
    <View style={{ gap: S.md }}>
      {/* Plusieurs joueurs à choisir (équipe de la semaine…) : les places se remplissent */}
      {max != null && max > 1 && (
        <View style={styles.slots}>
          {Array.from({ length: max }, (_, i) => {
            const p = chosen[i];
            return p ? (
              <Pressable key={p.id} onPress={() => toggle(p.id)} style={styles.slot} accessibilityLabel={`Retirer ${p.name}`}>
                <View style={styles.slotRing}>
                  <Face name={p.name} id={p.id} size={44} />
                </View>
                <Text style={styles.slotName} numberOfLines={1}>
                  {first(p.name)}
                </Text>
              </Pressable>
            ) : (
              <View key={`empty-${i}`} style={styles.slot}>
                <View style={[styles.slotRing, styles.slotEmpty]}>
                  <Text style={styles.slotNum}>{i + 1}</Text>
                </View>
                <Text style={[styles.slotName, { color: C.faint }]}>—</Text>
              </View>
            );
          })}
        </View>
      )}
      <View style={styles.searchBox}>
        <Ionicons name="search" size={18} color={C.faint} />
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
      </View>
      <View style={styles.grid}>
        {list.slice(0, 60).map((p) => {
          const on = value.includes(p.id);
          return (
            <Pressable
              key={p.id}
              onPress={() => toggle(p.id)}
              disabled={!on && full}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              style={({ pressed }) => [styles.tile, on && styles.tileOn, !on && full && { opacity: 0.4 }, pressed && { opacity: 0.7 }]}>
              {on && (
                <View style={styles.check}>
                  <Ionicons name="checkmark" size={14} color={C.bg} />
                </View>
              )}
              <Face name={p.name} id={p.id} size={52} />
              <Text style={[styles.tileName, on && { color: C.gold }]} numberOfLines={1}>
                {first(p.name)}
              </Text>
              <Text style={styles.tileLast} numberOfLines={1}>
                {rest(p.name) || p.nick || ' '}
              </Text>
              {!!pointsOf && <Text style={styles.tilePts}>+{pointsOf(p.id)} pts</Text>}
            </Pressable>
          );
        })}
      </View>
      {!list.length && (
        <Row style={{ justifyContent: 'center', padding: S.md }}>
          <T style={{ color: C.muted }}>Aucun joueur trouvé</T>
        </Row>
      )}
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
    minHeight: 56,
    backgroundColor: C.card,
  },
  optOn: { borderColor: C.gold, borderWidth: 2, backgroundColor: C.goldSoft },
  optText: { color: C.text, fontSize: 16, flex: 1 },
  pts: { color: C.gold, fontWeight: '900', fontSize: 13, fontVariant: ['tabular-nums'] },
  slots: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: C.card,
    borderRadius: R.md,
    borderWidth: 1,
    borderColor: C.border,
    padding: S.md,
  },
  slot: { alignItems: 'center', gap: 4, width: 56 },
  slotRing: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 2,
    borderColor: C.gold,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  slotEmpty: { borderStyle: 'dashed', borderColor: C.faint },
  slotNum: { color: C.faint, fontWeight: '900', fontSize: 16 },
  slotName: { color: C.text, fontSize: 11, fontWeight: '700' },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: S.sm,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: R.md,
    paddingHorizontal: S.md,
    backgroundColor: C.cardAlt,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: S.sm },
  tile: {
    width: '31.5%',
    alignItems: 'center',
    gap: 2,
    paddingVertical: S.md,
    paddingHorizontal: 4,
    borderRadius: R.md,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.card,
  },
  tileOn: { borderColor: C.gold, borderWidth: 2, backgroundColor: C.goldSoft },
  tileName: { color: C.text, fontWeight: '800', fontSize: 14, marginTop: 4 },
  tileLast: { color: C.muted, fontSize: 11 },
  tilePts: { color: C.gold, fontWeight: '900', fontSize: 12, marginTop: 2 },
  check: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: C.gold,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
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
  search: { flex: 1, paddingVertical: 12, color: C.text, fontSize: 16 },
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

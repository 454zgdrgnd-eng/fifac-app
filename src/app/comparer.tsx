import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Face } from '@/components/face';
import { getFiveAverages } from '@/components/season-board';
import { Card, Loading, Row, Screen, T } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { getMe } from '@/lib/api';
import { normName } from '@/lib/names';
import { getSeason, type SeasonPlayer } from '@/lib/season';

/** Deux joueurs face à face : leurs stats de la saison, ligne par ligne (le meilleur en or). */
type Line = {
  label: string;
  v: (p: SeasonPlayer) => number;
  fmt?: (n: number) => string;
  lowerIsBetter?: boolean;
  /** Pas de chiffre pour ce joueur (ex. aucun five noté) : « – », et la ligne ne compte pour personne. */
  none?: (p: SeasonPlayer) => boolean;
};
type Player = SeasonPlayer & { avg?: number };
const dec = (n: number) => n.toFixed(1).replace('.', ',');
/** Compétitions, joueurs de champ (ou un gardien face à un joueur de champ) : les buts. */
const COMP_FIELD: Line[] = [
  { label: 'Buts', v: (p) => p.goals },
  { label: 'Buts par match', v: (p) => (p.matches ? p.goals / p.matches : 0), fmt: dec },
  { label: 'Hommes du match', v: (p) => p.motm },
  { label: 'Titres', v: (p) => p.titles },
];
/** Compétitions, deux gardiens : leurs stats de gardien, pas de buts. */
const COMP_KEEPER: Line[] = [
  { label: 'Clean sheets', v: (p) => p.cleanSheets },
  {
    label: 'Buts pris par match',
    v: (p) => (p.matches ? p.conceded / p.matches : 0),
    fmt: dec,
    lowerIsBetter: true,
    none: (p) => !p.matches,
  },
  { label: 'Hommes du match', v: (p) => p.motm },
  { label: 'Titres', v: (p) => p.titles },
];
/** FIFAC League : les fives. */
const LEAGUE: Line[] = [
  { label: 'Note moyenne', v: (p) => (p as Player).avg ?? 0, fmt: (n) => `${dec(n)}/10`, none: (p) => !(p as Player).avg },
  { label: 'Équipe de la semaine', v: (p) => p.weekly },
  { label: 'Joueur du mois', v: (p) => p.monthly },
];
/** a bat b sur cette ligne ? (jamais si l'un des deux n'a pas de chiffre) */
const beats = (l: Line, a: SeasonPlayer, b: SeasonPlayer) =>
  !l.none?.(a) && !l.none?.(b) && (l.lowerIsBetter ? l.v(a) < l.v(b) : l.v(a) > l.v(b));

export default function Comparer() {
  const season = useLoad(getSeason);
  const avgs = useLoad(() => getFiveAverages(1));
  const me = useLoad(getMe);
  const [a, setA] = useState<string | null>(null);
  const [b, setB] = useState<string | null>(null);
  const [picking, setPicking] = useState<'a' | 'b' | null>(null);
  if (!season.data) return <Loading />;
  // Tous ceux qui ont joué cette saison : en compétition ou aux fives
  const players: Player[] = season.data.players
    .map((p) => ({ ...p, avg: (p.profileId && avgs.data?.get(p.profileId)) || 0 }))
    .filter((p) => p.matches > 0 || p.weekly > 0 || p.monthly > 0 || p.avg > 0);
  // Par défaut : moi à gauche
  const mine = me.data?.userId ? players.find((p) => p.profileId === me.data?.userId)?.key : null;
  const pa = players.find((p) => p.key === (a ?? mine)) ?? null;
  const pb = players.find((p) => p.key === b) ?? null;
  const keepers = !!pa?.isKeeper && !!pb?.isKeeper;
  const sections: { title: string; lines: Line[] }[] = [
    { title: keepers ? '🏆 Compétitions · duel de gardiens' : '🏆 Compétitions', lines: keepers ? COMP_KEEPER : COMP_FIELD },
    { title: '⚽ FIFAC League', lines: LEAGUE },
  ];
  const all = sections.flatMap((x) => x.lines);
  const score = pa && pb ? all.reduce((n, l) => n + (beats(l, pa, pb) ? 1 : beats(l, pb, pa) ? -1 : 0), 0) : 0;

  return (
    <Screen>
      <Row style={{ alignItems: 'flex-start' }}>
        <Slot p={pa} onPress={() => setPicking('a')} />
        <Text style={styles.vs}>VS</Text>
        <Slot p={pb} onPress={() => setPicking('b')} />
      </Row>

      {pa && pb ? (
        sections.map((sec) => (
          <Card key={sec.title} style={{ gap: 0 }}>
            <T variant="label" style={{ color: C.gold, textAlign: 'center', marginBottom: S.sm }}>
              {sec.title}
            </T>
            {sec.lines.map((l, i) => {
              const f = (p: SeasonPlayer) => (l.none?.(p) ? '–' : (l.fmt ?? String)(l.v(p)));
              return (
                <View key={l.label} style={[styles.line, i > 0 && styles.lineSep]}>
                  <Text style={[styles.val, beats(l, pa, pb) && styles.win]}>{f(pa)}</Text>
                  <Text style={styles.label}>{l.label}</Text>
                  <Text style={[styles.val, beats(l, pb, pa) && styles.win]}>{f(pb)}</Text>
                </View>
              );
            })}
          </Card>
        ))
      ) : (
        <T style={{ color: C.muted, textAlign: 'center' }}>Touche un rond pour choisir un joueur.</T>
      )}
      {pa && pb && (
        <T variant="small" style={{ color: C.muted, textAlign: 'center' }}>
          {score === 0
            ? 'Égalité parfaite 🤝'
            : `${score > 0 ? pa.name.split(' ')[0] : pb.name.split(' ')[0]} devant sur ${Math.abs(score)} ligne${Math.abs(score) > 1 ? 's' : ''}`}
        </T>
      )}

      <Picker
        visible={!!picking}
        players={players}
        onClose={() => setPicking(null)}
        onPick={(k) => {
          if (picking === 'a') setA(k);
          else setB(k);
          setPicking(null);
        }}
      />
    </Screen>
  );
}

function Slot({ p, onPress }: { p: SeasonPlayer | null; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={{ flex: 1, alignItems: 'center', gap: 6 }} accessibilityRole="button">
      {p ? (
        <View style={styles.ring}>
          <Face name={p.name} id={p.profileId ?? p.key} size={72} />
        </View>
      ) : (
        <View style={[styles.ring, styles.empty]}>
          <Ionicons name="add" size={30} color={C.gold} />
        </View>
      )}
      <T style={{ fontWeight: '900', textAlign: 'center' }} numberOfLines={2}>
        {p ? p.name : 'Choisir'}
      </T>
      {!!p && (
        <T variant="small" style={{ color: C.gold, fontWeight: '800' }}>
          Changer
        </T>
      )}
    </Pressable>
  );
}

function Picker({
  visible,
  players,
  onClose,
  onPick,
}: {
  visible: boolean;
  players: SeasonPlayer[];
  onClose: () => void;
  onPick: (key: string) => void;
}) {
  const [q, setQ] = useState('');
  const nq = normName(q);
  const list = players.filter((p) => !nq || normName(p.name).includes(nq)).sort((x, y) => x.name.localeCompare(y.name));
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={styles.sheet}>
        <Row style={{ justifyContent: 'space-between' }}>
          <T variant="h3">Choisir un joueur</T>
          <Pressable onPress={onClose} hitSlop={10}>
            <Ionicons name="close" size={24} color={C.muted} />
          </Pressable>
        </Row>
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="Chercher un joueur"
          placeholderTextColor={C.faint}
          style={styles.search}
          autoCorrect={false}
        />
        <ScrollView style={{ maxHeight: 420 }}>
          {list.map((p) => (
            <Pressable key={p.key} onPress={() => onPick(p.key)} style={({ pressed }) => [styles.pick, pressed && { opacity: 0.6 }]}>
              <Face name={p.name} id={p.profileId ?? p.key} size={32} />
              <T style={{ flex: 1, fontWeight: '700' }}>{p.name}</T>
              <Ionicons name="chevron-forward" size={14} color={C.faint} />
            </Pressable>
          ))}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  vs: { color: C.gold, fontWeight: '900', fontSize: 22, marginTop: 28 },
  ring: { width: 84, height: 84, borderRadius: 42, borderWidth: 2, borderColor: C.gold, alignItems: 'center', justifyContent: 'center' },
  empty: { borderStyle: 'dashed', backgroundColor: C.goldSoft },
  line: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12 },
  lineSep: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.border },
  val: { width: 64, textAlign: 'center', color: C.muted, fontSize: 18, fontWeight: '800', fontVariant: ['tabular-nums'] },
  win: { color: C.gold, fontWeight: '900' },
  label: { flex: 1, textAlign: 'center', color: C.text, fontSize: 13, fontWeight: '700' },
  backdrop: { flex: 1, backgroundColor: '#000000A0' },
  sheet: { backgroundColor: C.card, padding: S.lg, gap: S.md, borderTopLeftRadius: R.lg, borderTopRightRadius: R.lg },
  search: {
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: R.md,
    paddingHorizontal: S.md,
    paddingVertical: 12,
    color: C.text,
    backgroundColor: C.cardAlt,
    fontSize: 16,
  },
  pick: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: 10 },
});

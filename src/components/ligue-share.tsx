import Ionicons from '@expo/vector-icons/Ionicons';
import { useRef, useState } from 'react';
import { Pressable, Share, StyleSheet, Text, View, type ViewInstance } from 'react-native';

import { Bib } from '@/components/ligue-parts';
import { Logo, Row, T } from '@/components/ui';
import { C, Fonts, R, S } from '@/constants/theme';
import { captureView } from '@/lib/capture';
import type { LeagueBundle } from '@/lib/ligue';

/** Fin du five : l'affiche du résultat, à partager dans le groupe ou en story. */
export function LigueResultPoster({ data }: { data: LeagueBundle }) {
  const ref = useRef<ViewInstance>(null);
  const [busy, setBusy] = useState(false);
  const league = data.league!;
  const top = data.standings[0];
  const winner = league.teams[top.team];
  const scorer = data.scorers[0];
  const date = new Date(data.b.five.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

  const text = [
    `🏆 FIFAC League · ${date}`,
    `Les ${winner.name} gagnent le five ! (${top.pts} pts)`,
    ...data.standings.map((r, i) => `${i + 1}. ${league.teams[r.team]?.name} · ${r.pts} pts`),
    scorer ? `⚽ Meilleur buteur : ${scorer.name} (${scorer.goals})` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const share = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const uri = await captureView(ref).catch(() => null);
      await Share.share(uri ? { url: uri, message: text } : { message: text });
    } catch {
      // partage annulé
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ gap: S.sm }}>
      <View ref={ref} collapsable={false} style={styles.poster}>
        <View style={[styles.band, { backgroundColor: winner.color }]} />
        <View style={{ alignItems: 'center', gap: 6 }}>
          <Logo width={110} />
          <Text style={styles.kicker}>FIFAC LEAGUE</Text>
          <Text style={styles.date}>{date.charAt(0).toUpperCase() + date.slice(1)}</Text>
        </View>
        <View style={{ alignItems: 'center', gap: 4, marginVertical: S.md }}>
          <Text style={{ fontSize: 40 }}>🏆</Text>
          <Text style={styles.win}>
            Les <Text style={{ color: winner.color }}>{winner.name}</Text>
          </Text>
          <Text style={styles.winSub}>gagnent le five</Text>
        </View>
        <View style={{ gap: 6 }}>
          {data.standings.map((r, i) => {
            const t = league.teams[r.team];
            return (
              <Row key={r.team} style={styles.line}>
                <Text style={[styles.pos, i === 0 && { color: C.gold }]}>{i + 1}</Text>
                <Bib color={t?.color ?? C.faint} size={12} />
                <Text style={styles.team}>{t?.name}</Text>
                <Text style={styles.small}>
                  {r.won}G {r.drawn}N {r.lost}P
                </Text>
                <Text style={styles.pts}>{r.pts} pts</Text>
              </Row>
            );
          })}
        </View>
        {scorer && (
          <Text style={styles.scorer}>
            ⚽ Meilleur buteur : <Text style={{ color: C.text, fontWeight: '900' }}>{scorer.name}</Text> ({scorer.goals})
          </Text>
        )}
        <Text style={styles.players}>{winner.players.map((p) => p.n).join(' · ')}</Text>
      </View>
      <Pressable onPress={share} style={({ pressed }) => [styles.btn, pressed && { opacity: 0.8 }]}>
        <Ionicons name="share-social" size={18} color={C.bg} />
        <Text style={styles.btnTxt}>{busy ? 'Un instant…' : 'Partager le résultat'}</Text>
      </Pressable>
      <T variant="small" style={{ color: C.muted, textAlign: 'center' }}>
        Poste-le dans le groupe ou en story 🔥
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  poster: {
    backgroundColor: '#0B0F19',
    borderRadius: R.lg,
    borderWidth: 1.5,
    borderColor: C.gold,
    padding: S.lg,
    paddingTop: S.xl,
    overflow: 'hidden',
    gap: S.sm,
  },
  band: { position: 'absolute', top: 0, left: 0, right: 0, height: 6 },
  kicker: { color: C.gold, fontSize: 12, fontWeight: '900', letterSpacing: 3 },
  date: { color: C.muted, fontSize: 14 },
  win: { color: C.text, fontFamily: Fonts.serif, fontSize: 34, fontWeight: '700' },
  winSub: { color: C.text, fontSize: 18, fontWeight: '800' },
  line: { gap: 8, paddingVertical: 4, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.border },
  pos: { color: C.muted, fontWeight: '900', width: 16 },
  team: { color: C.text, fontWeight: '800', fontSize: 15, flex: 1 },
  small: { color: C.muted, fontSize: 12, fontVariant: ['tabular-nums'] },
  pts: { color: C.gold, fontWeight: '900', width: 52, textAlign: 'right' },
  scorer: { color: C.muted, textAlign: 'center', marginTop: S.sm },
  players: { color: C.faint, fontSize: 12, textAlign: 'center' },
  btn: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.gold,
    borderRadius: R.pill,
    paddingVertical: 14,
  },
  btnTxt: { color: C.bg, fontWeight: '900', fontSize: 16 },
});

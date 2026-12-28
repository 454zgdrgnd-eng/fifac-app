import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Row, T } from '@/components/ui';
import { C, Fonts, R, S } from '@/constants/theme';
import type { LeaguePlayer, LeagueTeam, Standing } from '@/lib/ligue';

/** En-tête « FIFAC LEAGUE » (même style que « Histoire de la FIFAC »). */
export function LigueHeader({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) {
  return (
    <View style={{ alignItems: 'center', gap: 6, paddingVertical: S.sm }}>
      <View style={styles.line} />
      <Text style={styles.kicker}>FIFAC LEAGUE</Text>
      <Text style={styles.title}>{title}</Text>
      {!!sub && <T style={{ color: C.muted, textAlign: 'center' }}>{sub}</T>}
      {!!right && <View style={{ alignSelf: 'center' }}>{right}</View>}
      <View style={styles.line} />
    </View>
  );
}

/** Pastille de chasuble. */
export function Bib({ color, size = 12 }: { color: string; size?: number }) {
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />;
}

/** Chrono d'un match (temps écoulé depuis le coup d'envoi), rouge quand le temps est dépassé. */
export function MatchClock({ startedAt, minutes }: { startedAt: string; minutes: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const ms = Math.max(0, now - new Date(startedAt).getTime());
  const s = Math.floor(ms / 1000);
  const over = s >= minutes * 60;
  return (
    <Text style={[styles.clock, over && { color: C.live }]}>
      {String(Math.floor(s / 60)).padStart(2, '0')}:{String(s % 60).padStart(2, '0')}
      <Text style={{ color: C.faint, fontSize: 13, fontWeight: '700' }}> / {minutes}:00</Text>
    </Text>
  );
}

/** Classement du soir. */
export function StandingsTable({ rows, teams }: { rows: Standing[]; teams: LeagueTeam[] }) {
  return (
    <View style={{ gap: 2 }}>
      <Row style={styles.head}>
        <Text style={[styles.h, { width: 18 }]}>#</Text>
        <Text style={[styles.h, { flex: 1 }]}>Équipe</Text>
        <Text style={[styles.h, styles.c]}>MJ</Text>
        <Text style={[styles.h, styles.c]}>G</Text>
        <Text style={[styles.h, styles.c]}>N</Text>
        <Text style={[styles.h, styles.c]}>P</Text>
        <Text style={[styles.h, styles.c]}>Diff</Text>
        <Text style={[styles.h, styles.c]}>Pts</Text>
      </Row>
      {rows.map((r, i) => {
        const t = teams[r.team];
        const diff = r.gf - r.ga;
        return (
          <Row key={r.team} style={{ paddingVertical: 6 }}>
            <Text style={[styles.v, { width: 18, color: i === 0 ? C.gold : C.muted, fontWeight: '900' }]}>{i + 1}</Text>
            <Row style={{ flex: 1, gap: 8 }}>
              <Bib color={t?.color ?? C.faint} />
              <T style={{ fontWeight: '800' }}>{t?.name ?? '?'}</T>
            </Row>
            <Text style={[styles.v, styles.c]}>{r.played}</Text>
            <Text style={[styles.v, styles.c]}>{r.won}</Text>
            <Text style={[styles.v, styles.c]}>{r.drawn}</Text>
            <Text style={[styles.v, styles.c]}>{r.lost}</Text>
            <Text style={[styles.v, styles.c]}>{diff > 0 ? `+${diff}` : diff}</Text>
            <Text style={[styles.v, styles.c, { color: C.gold, fontWeight: '900', fontSize: 16 }]}>{r.pts}</Text>
          </Row>
        );
      })}
    </View>
  );
}

/** Liste à choisir (buteur, gardien) en bas de l'écran. */
export function PickerSheet({
  open,
  title,
  color,
  players,
  extra,
  onPick,
  onClose,
}: {
  open: boolean;
  title: string;
  color?: string;
  players: LeaguePlayer[];
  extra?: { label: string; icon: React.ComponentProps<typeof Ionicons>['name'] };
  onPick: (p: LeaguePlayer | null) => void;
  onClose: () => void;
}) {
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={styles.sheet}>
        <Row style={{ justifyContent: 'space-between', marginBottom: S.sm }}>
          <Row style={{ gap: 8 }}>
            {!!color && <Bib color={color} size={14} />}
            <T variant="h3">{title}</T>
          </Row>
          <Pressable onPress={onClose} hitSlop={10}>
            <Ionicons name="close" size={24} color={C.muted} />
          </Pressable>
        </Row>
        <ScrollView style={{ maxHeight: 420 }}>
          {players.map((p) => (
            <Pressable key={p.s} onPress={() => onPick(p)} style={({ pressed }) => [styles.pick, pressed && { opacity: 0.6 }]}>
              <T style={{ fontWeight: '700', fontSize: 17 }}>{p.n}</T>
            </Pressable>
          ))}
          {extra && (
            <Pressable onPress={() => onPick(null)} style={({ pressed }) => [styles.pick, pressed && { opacity: 0.6 }]}>
              <Row style={{ gap: 8 }}>
                <Ionicons name={extra.icon} size={18} color={C.muted} />
                <T style={{ color: C.muted, fontSize: 16 }}>{extra.label}</T>
              </Row>
            </Pressable>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

export const ligueStyles = StyleSheet.create({
  score: { color: C.text, fontSize: 40, fontWeight: '900', fontVariant: ['tabular-nums'], minWidth: 44, textAlign: 'center' },
  teamName: { color: C.text, fontSize: 16, fontWeight: '900', textAlign: 'center' },
});

const styles = StyleSheet.create({
  line: { width: 70, height: 2, backgroundColor: C.gold, opacity: 0.7, borderRadius: 1 },
  kicker: { color: C.gold, fontSize: 12, fontWeight: '900', letterSpacing: 3 },
  title: { color: C.text, fontFamily: Fonts.serif, fontSize: 28, fontWeight: '700', textAlign: 'center' },
  clock: { color: C.gold, fontSize: 22, fontWeight: '900', fontVariant: ['tabular-nums'] },
  head: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.border, paddingBottom: 6 },
  h: { color: C.faint, fontSize: 11, fontWeight: '800' },
  c: { width: 30, textAlign: 'center' },
  v: { color: C.text, fontSize: 14, fontVariant: ['tabular-nums'] },
  backdrop: { flex: 1, backgroundColor: '#0008' },
  sheet: {
    backgroundColor: C.card,
    borderTopLeftRadius: R.lg,
    borderTopRightRadius: R.lg,
    padding: S.lg,
    paddingBottom: S.xxl,
    borderWidth: 1,
    borderColor: C.border,
  },
  liveCard: {
    backgroundColor: C.glass,
    borderRadius: R.md,
    borderWidth: 1.5,
    borderColor: C.live,
    padding: S.lg,
    gap: S.sm,
  },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.live },
  liveKicker: { color: C.live, fontSize: 12, fontWeight: '900', letterSpacing: 1.5 },
  liveScore: { color: C.text, fontSize: 30, fontWeight: '900', fontVariant: ['tabular-nums'] },
  pick: { paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.border },
});

/** Accueil : la soirée de FIFAC League en direct. */
export function LigueLiveCard({ data }: { data: import('@/lib/ligue').LeagueBundle }) {
  const league = data.league!;
  const live = data.matches.filter((m) => m.status === 'en_cours');
  const done = data.matches.filter((m) => m.status === 'fini').length;
  const leader = data.standings[0];
  const lt = leader && league.teams[leader.team];
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/ligue/[id]', params: { id: league.id } })}
      style={({ pressed }) => [styles.liveCard, pressed && { opacity: 0.85 }]}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Row style={{ gap: 6 }}>
          <View style={styles.dot} />
          <Text style={styles.liveKicker}>FIFAC LEAGUE · EN DIRECT</Text>
        </Row>
        <T variant="small" style={{ color: C.muted }}>
          {done}/{data.matches.length} matchs
        </T>
      </Row>
      {live.map((m) => {
        const sc = scoreOfLive(m, data.goals);
        const h = league.teams[m.home];
        const a = league.teams[m.away];
        return (
          <Row key={m.id} style={{ justifyContent: 'center', gap: 10, paddingVertical: 4 }}>
            <Row style={{ flex: 1, justifyContent: 'flex-end', gap: 6 }}>
              <T style={{ fontWeight: '900', fontSize: 17 }}>{h?.name}</T>
              <Bib color={h?.color ?? C.faint} size={14} />
            </Row>
            <Text style={styles.liveScore}>
              {sc.home} - {sc.away}
            </Text>
            <Row style={{ flex: 1, gap: 6 }}>
              <Bib color={a?.color ?? C.faint} size={14} />
              <T style={{ fontWeight: '900', fontSize: 17 }}>{a?.name}</T>
            </Row>
          </Row>
        );
      })}
      {!live.length && <T style={{ color: C.muted, textAlign: 'center' }}>Pause entre deux matchs</T>}
      <Row style={{ justifyContent: 'space-between' }}>
        {lt ? (
          <Row style={{ gap: 6 }}>
            <T variant="small" style={{ color: C.muted }}>
              En tête :
            </T>
            <Bib color={lt.color} size={10} />
            <T variant="small" style={{ fontWeight: '800' }}>
              {lt.name} · {leader.pts} pts
            </T>
          </Row>
        ) : (
          <View />
        )}
        <Row style={{ gap: 2 }}>
          <T variant="small" style={{ color: C.gold, fontWeight: '800' }}>
            Suivre
          </T>
          <Ionicons name="chevron-forward" size={14} color={C.gold} />
        </Row>
      </Row>
    </Pressable>
  );
}

const scoreOfLive = (m: import('@/lib/ligue').LeagueMatch, goals: import('@/lib/ligue').LeagueGoal[]) => ({
  home: goals.filter((g) => g.match_id === m.id && g.team === m.home).length,
  away: goals.filter((g) => g.match_id === m.id && g.team === m.away).length,
});

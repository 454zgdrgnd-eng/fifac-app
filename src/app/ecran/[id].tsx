import Ionicons from '@expo/vector-icons/Ionicons';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import * as ScreenOrientation from 'expo-screen-orientation';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { Animated, Image, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { useLoad } from '@/hooks/use-load';
import { computeStandings, getTournamentBundle, topScorers, type TournamentBundle } from '@/lib/api';
import { atHalfTime, clockRunning, fmtClock, remainingMs } from '@/lib/clock';
import type { Match, Team } from '@/lib/types';

/* Plateau télé : noir, crème, rouge et or (comme l'écran de la CDM 6) */
const NIGHT = '#0B0B0C';
const PANEL = '#151516';
const PAPER = '#F3EFE6';
const MUTED = '#9B968C';
const LINE = 'rgba(243,239,230,0.12)';
const GOLD = '#D8B25A';
const RED = '#D0202E';

/**
 * Écran géant d'une compétition, en paysage : match en direct (score, chrono, buteurs), classements,
 * trophées et programme. Une animation « BUT ! » s'affiche à chaque but. À projeter sur une télé
 * (recopie de l'écran / AirPlay, ou câble HDMI).
 */
export default function Ecran() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: b } = useLoad(() => getTournamentBundle(id), [id], 2_000);
  const now = useNow(500);
  const { width, height } = useWindowDimensions();
  const fx = useGoalFx(b);

  // Paysage, écran toujours allumé
  useEffect(() => {
    if (Platform.OS !== 'web') ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch(() => {});
    activateKeepAwakeAsync('ecran-geant').catch(() => {});
    return () => {
      if (Platform.OS !== 'web') ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
      deactivateKeepAwake('ecran-geant').catch(() => {});
    };
  }, []);

  // Taille de base : tout se règle sur la hauteur de l'écran (téléphone, tablette ou télé)
  const u = Math.max(6, Math.min(width / 100, height / 56));
  const st = makeStyles(u);

  if (!b) {
    return (
      <View style={[st.root, { alignItems: 'center', justifyContent: 'center' }]}>
        <Stack.Screen options={{ headerShown: false }} />
        <Text style={st.muted}>Chargement…</Text>
      </View>
    );
  }

  const team = (tid: string | null | undefined) => b.teams.find((t) => t.id === tid) ?? null;
  const live = b.matches.filter((m) => m.status === 'en_direct');
  const upcoming = b.matches.filter((m) => m.status === 'a_venir').sort((x, y) => (x.kickoff ?? '').localeCompare(y.kickoff ?? ''));
  const done = b.matches.filter((m) => m.status === 'termine').sort((x, y) => (y.kickoff ?? '').localeCompare(x.kickoff ?? ''));
  const groups = computeStandings(
    b.teams.filter((t) => b.matches.some((m) => m.home_team_id === t.id || m.away_team_id === t.id)),
    b.matches,
  );
  const scorers = topScorers(b.goals, b.players).slice(0, 5);
  const motm = new Map<string, number>();
  b.matches.forEach((m) => m.status === 'termine' && m.motm_player_id && motm.set(m.motm_player_id, (motm.get(m.motm_player_id) ?? 0) + 1));
  const motmTop = [...motm.entries()]
    .map(([pid, n]) => ({ p: b.players.find((x) => x.id === pid), n }))
    .filter((x) => x.p)
    .sort((x, y) => y.n - x.n)
    .slice(0, 5);
  const playerName = (pid: string) => b.players.find((p) => p.id === pid)?.name ?? '?';
  const teamOfPlayer = (pid: string) => team(b.players.find((p) => p.id === pid)?.team_id);
  const final = b.matches.find((m) => /^finale/i.test(m.stage) && m.status === 'termine');
  const champion = final
    ? final.home_score !== final.away_score
      ? team(final.home_score > final.away_score ? final.home_team_id : final.away_team_id)
      : null
    : (team(b.tournament.winner_team_id) ?? null);
  const hhmm = new Date(now).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

  return (
    <View style={st.root}>
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar hidden />

      {/* Bandeau du haut */}
      <View style={st.head}>
        <Image source={require('@/assets/images/logo.png')} style={st.logo} resizeMode="contain" />
        {live.length > 0 ? (
          <Text style={st.pill}>● EN DIRECT</Text>
        ) : (
          <Text style={[st.pill, { backgroundColor: PANEL, color: GOLD }]}>{champion ? 'TERMINÉ' : 'À SUIVRE'}</Text>
        )}
        <View style={{ flex: 1, alignItems: 'flex-end' }}>
          <Text style={st.tName} numberOfLines={1}>
            {b.tournament.name.toUpperCase()}
          </Text>
          {!!b.tournament.edition && <Text style={st.muted}>{b.tournament.edition}</Text>}
        </View>
        <Text style={st.time}>{hhmm}</Text>
        <Pressable onPress={() => router.back()} hitSlop={14} accessibilityLabel="Quitter l'écran géant">
          <Ionicons name="close" size={u * 2.6} color="rgba(243,239,230,0.35)" />
        </Pressable>
      </View>

      <View style={st.main}>
        {/* Colonne 1 : le direct */}
        <View style={[st.col, { flex: 1.3 }]}>
          {live.length ? (
            live
              .slice(0, 2)
              .map((m) => (
                <LiveCard
                  key={m.id}
                  m={m}
                  home={team(m.home_team_id)}
                  away={team(m.away_team_id)}
                  b={b}
                  now={now}
                  st={st}
                  compact={live.length > 1}
                />
              ))
          ) : (
            <View style={[st.panel, st.live, { justifyContent: 'center' }]}>
              {champion ? (
                <>
                  <Text style={st.tag}>CHAMPION</Text>
                  <Text style={st.champ} numberOfLines={2}>
                    {champion.name.toUpperCase()}
                  </Text>
                  <Text style={st.serif}>
                    {b.tournament.name}
                    {b.tournament.edition ? ` · ${b.tournament.edition}` : ''}
                  </Text>
                </>
              ) : upcoming[0] ? (
                <>
                  <Text style={st.tag}>PROCHAIN MATCH</Text>
                  <Text style={st.muted}>
                    {upcoming[0].stage}
                    {upcoming[0].kickoff
                      ? ` · ${new Date(upcoming[0].kickoff).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`
                      : ''}
                  </Text>
                  <TeamLine t={team(upcoming[0].home_team_id)} st={st} big />
                  <Text style={st.vs}>contre</Text>
                  <TeamLine t={team(upcoming[0].away_team_id)} st={st} big />
                </>
              ) : (
                <Text style={st.muted}>Le programme arrive bientôt.</Text>
              )}
              {done[0] && (
                <Text style={[st.muted, st.last]}>
                  Dernier résultat : <Text style={{ color: PAPER, fontWeight: '800' }}>{team(done[0].home_team_id)?.name}</Text>{' '}
                  {done[0].home_score}–{done[0].away_score}{' '}
                  <Text style={{ color: PAPER, fontWeight: '800' }}>{team(done[0].away_team_id)?.name}</Text>
                </Text>
              )}
            </View>
          )}
        </View>

        {/* Colonne 2 : classements */}
        <View style={[st.col, { flex: 1 }]}>
          {groups.slice(0, 2).map((g) => (
            <View key={g.group} style={[st.panel, { flex: 1 }]}>
              <PanelHead title={g.group} sub="Classement" st={st} />
              <View style={st.trow}>
                <Text style={[st.th, { flex: 1, textAlign: 'left' }]}>Équipe</Text>
                {['J', '+/-', 'Pts'].map((h) => (
                  <Text key={h} style={st.th}>
                    {h}
                  </Text>
                ))}
              </View>
              {g.rows.map((r, i) => (
                <View key={r.team.id} style={[st.trow, { borderTopWidth: 1, borderTopColor: LINE }]}>
                  <Text style={[st.rank, i === 0 && { color: GOLD }]}>{i + 1}</Text>
                  <View style={[st.sq, { backgroundColor: r.team.color ?? GOLD }]} />
                  <Text style={[st.td, { flex: 1, textAlign: 'left', fontWeight: '800' }]} numberOfLines={1}>
                    {r.team.name}
                  </Text>
                  <Text style={st.td}>{r.played}</Text>
                  <Text style={st.td}>{r.gf - r.ga > 0 ? `+${r.gf - r.ga}` : r.gf - r.ga}</Text>
                  <Text style={[st.td, st.pts]}>{r.points}</Text>
                </View>
              ))}
            </View>
          ))}
          {!groups.length && (
            <View style={[st.panel, { flex: 1 }]}>
              <PanelHead title="Classement" sub="" st={st} />
              <Text style={st.muted}>Les équipes arrivent bientôt.</Text>
            </View>
          )}
        </View>

        {/* Colonne 3 : trophées et programme */}
        <View style={[st.col, { flex: 0.95 }]}>
          <View style={[st.panel, { flex: 1 }]}>
            <Text style={st.trophy}>SOULIER D&apos;OR</Text>
            <Text style={st.serifSm}>Meilleur buteur</Text>
            {scorers.length ? (
              scorers.map((s, i) => (
                <RankLine key={s.player.id} i={i} name={s.player.name} color={team(s.player.team_id)?.color} v={s.goals} st={st} />
              ))
            ) : (
              <Text style={st.muted}>Pas encore de but.</Text>
            )}
          </View>
          <View style={[st.panel, { flex: 1 }]}>
            <Text style={st.trophy}>HOMME DU MATCH</Text>
            <Text style={st.serifSm}>À chaque rencontre</Text>
            {motmTop.length ? (
              motmTop.map((x, i) => <RankLine key={x.p!.id} i={i} name={x.p!.name} color={team(x.p!.team_id)?.color} v={x.n} st={st} />)
            ) : (
              <Text style={st.muted}>Après le premier match.</Text>
            )}
          </View>
        </View>
      </View>

      {/* Programme : prochains matchs */}
      <View style={st.ticker}>
        <Text style={[st.tkLbl, live.length ? null : { backgroundColor: NIGHT, color: GOLD }]}>
          {upcoming.length ? 'À SUIVRE' : 'RÉSULTATS'}
        </Text>
        {(upcoming.length ? upcoming : done).slice(0, 3).map((m) => (
          <View key={m.id} style={st.tkM}>
            <View style={[st.sq, { backgroundColor: team(m.home_team_id)?.color ?? GOLD }]} />
            <Text style={st.tkName} numberOfLines={1}>
              {team(m.home_team_id)?.name}
            </Text>
            <Text style={st.tkScore} numberOfLines={1}>
              {m.status === 'a_venir' ? 'vs' : `${m.home_score}–${m.away_score}`}
            </Text>
            <Text style={st.tkName} numberOfLines={1}>
              {team(m.away_team_id)?.name}
            </Text>
            <View style={[st.sq, { backgroundColor: team(m.away_team_id)?.color ?? GOLD }]} />
          </View>
        ))}
      </View>

      {/* Animation de but */}
      {fx && (
        <Animated.View style={[st.fx, { opacity: fx.opacity, backgroundColor: 'rgba(11,11,12,0.94)' }]} pointerEvents="none">
          <View style={[st.fxGlow, { backgroundColor: teamOfPlayer(fx.playerId)?.color ?? GOLD }]} />
          <Animated.Text style={[st.fxBig, { transform: [{ scale: fx.scale }] }]}>BUT !</Animated.Text>
          <Text style={st.fxWho} numberOfLines={1}>
            {playerName(fx.playerId).toUpperCase()}
            {fx.own ? ' (CSC)' : ''}
          </Text>
          <Text style={st.fxScore} numberOfLines={1}>
            {team(fx.match.home_team_id)?.name} {fx.match.home_score} – {fx.match.away_score} {team(fx.match.away_team_id)?.name}
          </Text>
        </Animated.View>
      )}
    </View>
  );
}

function LiveCard({
  m,
  home,
  away,
  b,
  now,
  st,
  compact,
}: {
  m: Match;
  home: Team | null;
  away: Team | null;
  b: TournamentBundle;
  now: number;
  st: Styles;
  compact: boolean;
}) {
  const rem = remainingMs(m, now);
  const who = (tid: string | undefined) => {
    const g = b.goals
      .filter((x) => x.match_id === m.id && x.team_id === tid)
      .map((x) => ({ name: b.players.find((p) => p.id === x.player_id)?.name ?? '?', minute: x.minute }));
    const og = (m.own_goals ?? [])
      .filter((x) => x.team_id === tid)
      .map((x) => ({ name: `${b.players.find((p) => p.id === x.player_id)?.name ?? '?'} (csc)`, minute: x.minute }));
    return [...g, ...og]
      .sort((x, y) => (x.minute ?? 0) - (y.minute ?? 0))
      .map((x) => `${x.name}${x.minute != null ? ` ${x.minute}′` : ''}`)
      .join(' · ');
  };
  return (
    <View style={[st.panel, st.live]}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={st.tag}>{m.stage.toUpperCase()}</Text>
      </View>
      {[home, away].map((t, i) => (
        <View key={i} style={[st.liveRow, { borderLeftColor: t?.color ?? GOLD }]}>
          <View style={{ flex: 1 }}>
            <Text style={[st.liveName, compact && { fontSize: st.liveName.fontSize * 0.65 }]} numberOfLines={2}>
              {(t?.name ?? '?').toUpperCase()}
            </Text>
            {!!who(t?.id) && (
              <Text style={st.who} numberOfLines={1}>
                {who(t?.id)}
              </Text>
            )}
          </View>
          <Text style={[st.liveScore, compact && { fontSize: st.liveScore.fontSize * 0.55 }]}>{i === 0 ? m.home_score : m.away_score}</Text>
        </View>
      ))}
      <View style={st.clk}>
        <Text style={[st.clock, compact && { fontSize: st.clock.fontSize * 0.55 }, rem <= 0 && clockRunning(m) && { color: '#FF4B55' }]}>
          {atHalfTime(m) ? 'MI-TEMPS' : rem < 0 ? `+${fmtClock(-rem)}` : fmtClock(rem)}
        </Text>
        <Text style={st.muted}>{clockRunning(m) ? 'temps restant' : 'chrono arrêté'}</Text>
      </View>
    </View>
  );
}

function TeamLine({ t, st, big }: { t: Team | null; st: Styles; big?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={[st.sq, big && { width: st.sq.width * 1.6, height: st.sq.height * 1.6 }, { backgroundColor: t?.color ?? GOLD }]} />
      <Text style={st.idleTeam} numberOfLines={1}>
        {(t?.name ?? 'À définir').toUpperCase()}
      </Text>
    </View>
  );
}

function RankLine({ i, name, color, v, st }: { i: number; name: string; color?: string | null; v: number; st: Styles }) {
  return (
    <View style={[st.trow, { borderTopWidth: 1, borderTopColor: LINE }]}>
      <Text style={[st.rank, i === 0 && { color: GOLD }]}>{i + 1}</Text>
      <View style={[st.sq, { backgroundColor: color ?? GOLD }]} />
      <Text style={[st.td, { flex: 1, textAlign: 'left', fontWeight: '800' }, i === 0 && { color: GOLD }]} numberOfLines={1}>
        {name}
      </Text>
      <Text style={[st.td, st.pts]}>{v}</Text>
    </View>
  );
}

function PanelHead({ title, sub, st }: { title: string; sub: string; st: Styles }) {
  return (
    <View style={st.ph}>
      <Text style={st.phTitle}>{title.toUpperCase()}</Text>
      {!!sub && <Text style={st.phSub}>{sub.toUpperCase()}</Text>}
    </View>
  );
}

/** L'heure qui avance (chrono, horloge). */
function useNow(ms: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

/** Repère les nouveaux buts et lance l'animation « BUT ! » pendant 6 secondes. */
function useGoalFx(b: TournamentBundle | null) {
  const seen = useRef<Set<string> | null>(null);
  const [fx, setFx] = useState<{ playerId: string; match: Match; own: boolean; opacity: Animated.Value; scale: Animated.Value } | null>(
    null,
  );
  useEffect(() => {
    if (!b) return;
    const keys = new Map<string, { playerId: string; matchId: string; own: boolean }>();
    b.goals.forEach((g) => keys.set(`g:${g.id}`, { playerId: g.player_id, matchId: g.match_id, own: false }));
    b.matches.forEach((m) =>
      (m.own_goals ?? []).forEach((g, i) => keys.set(`o:${m.id}:${i}`, { playerId: g.player_id, matchId: m.id, own: true })),
    );
    if (!seen.current) {
      seen.current = new Set(keys.keys()); // au premier chargement : pas d'animation
      return;
    }
    const fresh = [...keys.entries()].filter(([k]) => !seen.current!.has(k));
    keys.forEach((_, k) => seen.current!.add(k));
    if (!fresh.length) return;
    const [, g] = fresh[fresh.length - 1];
    const match = b.matches.find((m) => m.id === g.matchId);
    if (!match) return;
    const opacity = new Animated.Value(0);
    const scale = new Animated.Value(0.4);
    const timer = setTimeout(() => setFx({ playerId: g.playerId, match, own: g.own, opacity, scale }), 0);
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 250, useNativeDriver: Platform.OS !== 'web' }),
      Animated.spring(scale, { toValue: 1, friction: 5, useNativeDriver: Platform.OS !== 'web' }),
    ]).start();
    const hide = setTimeout(() => {
      Animated.timing(opacity, { toValue: 0, duration: 600, useNativeDriver: Platform.OS !== 'web' }).start(() => setFx(null));
    }, 5_400);
    return () => {
      clearTimeout(timer);
      clearTimeout(hide);
    };
  }, [b]);
  return fx;
}

type Styles = ReturnType<typeof makeStyles>;

function makeStyles(u: number) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: NIGHT, paddingHorizontal: u * 2, paddingVertical: u * 1.2, gap: u * 1.2 },
    head: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: u * 1.6,
      paddingBottom: u * 0.8,
      borderBottomWidth: u * 0.25,
      borderBottomColor: PAPER,
    },
    logo: { width: u * 11, height: u * 3.2 },
    pill: {
      color: '#fff',
      backgroundColor: RED,
      fontWeight: '900',
      fontSize: u * 1.3,
      letterSpacing: 1,
      paddingHorizontal: u,
      paddingVertical: u * 0.3,
      overflow: 'hidden',
    },
    tName: { color: PAPER, fontWeight: '900', fontSize: u * 1.8, letterSpacing: 0.5 },
    time: {
      color: PAPER,
      fontWeight: '900',
      fontSize: u * 3,
      fontVariant: ['tabular-nums'],
      paddingLeft: u,
      borderLeftWidth: 1,
      borderLeftColor: 'rgba(243,239,230,0.2)',
    },
    main: { flex: 1, flexDirection: 'row', gap: u * 1.2, minHeight: 0 },
    col: { gap: u, minHeight: 0 },
    panel: {
      backgroundColor: PANEL,
      borderWidth: 1,
      borderColor: 'rgba(243,239,230,0.1)',
      borderRadius: 3,
      padding: u * 1.1,
      overflow: 'hidden',
    },
    live: { flex: 1, gap: u * 0.6, borderColor: 'rgba(216,178,90,0.35)' },
    tag: {
      alignSelf: 'flex-start',
      color: '#fff',
      backgroundColor: RED,
      fontWeight: '900',
      fontSize: u * 1.2,
      letterSpacing: 1,
      paddingHorizontal: u * 0.8,
      paddingVertical: u * 0.25,
      overflow: 'hidden',
    },
    liveRow: { flexDirection: 'row', alignItems: 'center', gap: u, borderLeftWidth: u * 0.5, paddingLeft: u },
    liveName: { color: PAPER, fontWeight: '900', fontSize: u * 3.2, letterSpacing: 0.3 },
    liveScore: { color: PAPER, fontWeight: '900', fontSize: u * 8, fontVariant: ['tabular-nums'], minWidth: u * 6, textAlign: 'right' },
    who: { color: '#C9C4B9', fontSize: u * 1.3, marginTop: 2 },
    clk: {
      flexDirection: 'row',
      alignItems: 'baseline',
      justifyContent: 'center',
      gap: u,
      paddingTop: u * 0.5,
      borderTopWidth: 1,
      borderTopColor: LINE,
    },
    clock: { color: GOLD, fontWeight: '900', fontSize: u * 5.5, fontVariant: ['tabular-nums'] },
    muted: { color: MUTED, fontSize: u * 1.3, fontWeight: '600' },
    vs: { color: MUTED, fontStyle: 'italic', fontSize: u * 2 },
    idleTeam: { color: PAPER, fontWeight: '900', fontSize: u * 3.6, flexShrink: 1 },
    champ: { color: GOLD, fontWeight: '900', fontSize: u * 6, lineHeight: u * 6.4 },
    serif: { color: '#C9C4B9', fontStyle: 'italic', fontSize: u * 1.8 },
    serifSm: { color: MUTED, fontStyle: 'italic', fontSize: u * 1.2, marginBottom: u * 0.4 },
    last: { marginTop: u * 0.6, paddingTop: u * 0.6, borderTopWidth: 1, borderTopColor: LINE },
    ph: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'baseline',
      marginTop: -u * 1.1,
      marginHorizontal: -u * 1.1,
      marginBottom: u * 0.5,
      paddingHorizontal: u * 1.1,
      paddingVertical: u * 0.45,
      backgroundColor: PAPER,
    },
    phTitle: { color: NIGHT, fontWeight: '900', fontSize: u * 1.8 },
    phSub: { color: '#94701F', fontWeight: '900', fontSize: u * 0.9, letterSpacing: 1 },
    trow: { flexDirection: 'row', alignItems: 'center', gap: u * 0.6, paddingVertical: u * 0.35 },
    th: { color: MUTED, fontWeight: '700', fontSize: u * 1, width: u * 3.4, textAlign: 'center' },
    td: { color: PAPER, fontSize: u * 1.45, width: u * 3.4, textAlign: 'center', fontVariant: ['tabular-nums'] },
    pts: { color: GOLD, fontWeight: '900', fontSize: u * 1.8 },
    rank: { color: MUTED, fontWeight: '800', fontSize: u * 1.3, width: u * 1.6 },
    sq: { width: u * 1.4, height: u * 1.4, borderRadius: 2 },
    trophy: { color: '#FF4B55', fontWeight: '900', fontSize: u * 1.9, letterSpacing: 0.5 },
    ticker: {
      flexDirection: 'row',
      alignItems: 'stretch',
      backgroundColor: PAPER,
      minHeight: u * 4.2,
      overflow: 'hidden',
      borderRadius: 2,
    },
    tkLbl: {
      color: '#fff',
      backgroundColor: RED,
      fontWeight: '900',
      fontSize: u * 1.3,
      letterSpacing: 1,
      paddingHorizontal: u * 1.2,
      textAlignVertical: 'center',
      lineHeight: u * 4.2,
    },
    tkM: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: u * 0.6,
      paddingHorizontal: u,
      borderLeftWidth: 1,
      borderLeftColor: 'rgba(11,11,12,0.15)',
    },
    tkName: { color: NIGHT, fontWeight: '900', fontSize: u * 1.6, flexShrink: 1 },
    tkScore: {
      flexShrink: 0,
      textAlign: 'center',
      color: PAPER,
      backgroundColor: NIGHT,
      fontWeight: '900',
      fontSize: u * 1.8,
      paddingHorizontal: u * 0.5,
      overflow: 'hidden',
      fontVariant: ['tabular-nums'],
    },
    fx: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', gap: u },
    fxGlow: { position: 'absolute', width: u * 60, height: u * 60, borderRadius: u * 30, opacity: 0.35 },
    fxBig: { color: GOLD, fontWeight: '900', fontSize: u * 16, lineHeight: u * 17 },
    fxWho: { color: PAPER, fontWeight: '900', fontSize: u * 5 },
    fxScore: { color: '#C9C4B9', fontWeight: '800', fontSize: u * 2.4 },
  });
}

import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { C, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { getCareersCached } from '@/lib/career';
import { normName } from '@/lib/names';
import type { TournamentBundle } from '@/lib/api';
import type { Player, Team } from '@/lib/types';
import { MatchCard } from './cards';
import { Face } from './face';
import { Card, Row, Segmented, T, TeamDot } from './ui';

const LINES = [
  { pos: 'Gardien', label: 'Gardien' },
  { pos: 'Défenseur', label: 'Défense' },
  { pos: 'Milieu', label: 'Milieu' },
  { pos: 'Attaquant', label: 'Attaque' },
] as const;

const coach = (t: Team) => t.name.replace(/^Équipe\s+/i, '');

/** 8 contre 8 en draft : le résultat en évidence quand le match est joué, puis un onglet par équipe. */
export function DraftView({ b }: { b: TournamentBundle }) {
  // Coach Rami d'abord, comme sur la une
  const teams = [...b.teams].sort((x, y) => y.name.localeCompare(x.name));
  const [tab, setTab] = useState(teams[0]?.id ?? '');
  const played = b.matches.filter((m) => m.status !== 'a_venir');
  const team = teams.find((t) => t.id === tab) ?? teams[0];
  // Poste du joueur dans l'équipe ; s'il n'a pas été précisé, celui de sa carte FIFAC
  const careers = useLoad(getCareersCached);
  const cardPos = (p: Player) =>
    careers.data?.find((c) => (p.profile_id ? c.profile.id === p.profile_id : normName(c.cardName) === normName(p.name)))?.position ?? null;
  const ps = b.players
    .filter((p) => p.team_id === team.id)
    .map((p) => ({ ...p, position: p.position ?? (cardPos(p) as Player['position']) }));
  return (
    <>
      {played.map((m) => (
        <View key={m.id} style={{ gap: S.sm }}>
          <T variant="label" style={{ color: C.gold }}>
            {m.status === 'en_direct' ? '● En direct' : 'Résultat'}
          </T>
          <MatchCard match={m} teams={b.teams} />
        </View>
      ))}
      <Segmented value={team.id} onChange={setTab} options={teams.map((t) => ({ value: t.id, label: coach(t) }))} />
      <Card style={{ gap: S.md }}>
        <Row>
          <TeamDot color={team.color} size={14} />
          <T variant="h3">{team.name}</T>
        </Row>
        {LINES.map((l) => {
          const line = ps.filter((p) => p.position === l.pos);
          if (!line.length) return null;
          return <Line key={l.pos} label={l.label} players={line} />;
        })}
        {ps.some((p) => !p.position) && <Line label="Poste non précisé" players={ps.filter((p) => !p.position)} muted />}
        {!ps.length && (
          <T variant="small" style={{ color: C.muted }}>
            Équipe à venir
          </T>
        )}
      </Card>
    </>
  );
}

function Line({ label, players, muted }: { label: string; players: Player[]; muted?: boolean }) {
  return (
    <View style={{ gap: 4 }}>
      <Text style={styles.label}>{label.toUpperCase()}</Text>
      {players.map((p) => (
        <Row key={p.id}>
          <Face name={p.name} id={p.profile_id} size={26} />
          <Text
            style={[styles.name, muted && { color: C.muted }]}
            onPress={() => router.push({ pathname: '/joueur/[id]', params: { id: p.profile_id ?? `n:${normName(p.name)}` } })}>
            {p.name}
          </Text>
        </Row>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { color: C.gold, fontSize: 11, fontWeight: '800', letterSpacing: 1.4 },
  name: { color: C.text, fontSize: 16, fontWeight: '700' },
});

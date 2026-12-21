import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { computeStandings, isEightVsEight, topScorers, type TournamentBundle } from '@/lib/api';
import { AWARD_LABELS, type AwardCategory } from '@/lib/types';
import { C, Fonts, S } from '@/constants/theme';
import { tap } from '@/lib/haptics';
import { normName } from '@/lib/names';
import { MatchCard } from './cards';
import { CompIcon } from './comp-icon';
import { Face } from './face';
import { Card, Empty, Row, SectionTitle, T, TeamDot, type IconName } from './ui';

/** Équipe technique qui range les joueurs récompensés hors de l'équipe gagnante : jamais affichée. */
export const OTHERS_TEAM = 'Autres joueurs récompensés';
export const realTeams = (b: TournamentBundle) => b.teams.filter((t) => t.name !== OTHERS_TEAM);

/** Onglets qui ont quelque chose à montrer (on cache ceux sans données). */
export function availableTabs(b: TournamentBundle) {
  const tabs: ('matchs' | 'classement' | 'equipes' | 'recompenses')[] = [];
  if (b.matches.length) tabs.push('matchs');
  if (computeStandings(realTeams(b), b.matches).some((g) => g.rows.some((r) => r.played > 0))) tabs.push('classement');
  if (realTeams(b).length) tabs.push('equipes');
  // 8v8 : pas de récompenses de tournoi, seulement l'homme du match de chaque rencontre
  if (!isEightVsEight(b.tournament.name) && (b.tournament.winner_team_id || b.awards.length || topScorers(b.goals, b.players).length))
    tabs.push('recompenses');
  return tabs;
}

export function MatchesView({ b }: { b: TournamentBundle }) {
  if (!b.matches.length) {
    return b.tournament.status === 'termine' ? (
      <Empty
        icon="trophy-outline"
        title="Détail des matchs non saisi"
        text="Pour cette édition, la FIFAC a gardé le vainqueur, les joueurs et les récompenses (onglets Équipes et Récompenses)."
      />
    ) : (
      <Empty title="Pas encore de matchs" text="Le programme sera publié ici." />
    );
  }
  const stages = [...new Set(b.matches.map((m) => m.stage))];
  return (
    <>
      {stages.map((stage) => (
        <View key={stage} style={{ gap: S.md }}>
          <SectionTitle>{stage}</SectionTitle>
          {b.matches
            .filter((m) => m.stage === stage)
            .map((m) => (
              <MatchCard key={m.id} match={m} teams={b.teams} />
            ))}
        </View>
      ))}
    </>
  );
}

export function StandingsView({ b }: { b: TournamentBundle }) {
  const groups = computeStandings(b.teams, b.matches);
  if (!b.teams.length) return <Empty title="Équipes pas encore révélées" text="Révélation en live sur Foot Sans Filtre." />;
  if (!b.matches.some((m) => m.status === 'termine')) return <Empty icon="podium-outline" title="Classement après les premiers matchs" />;
  return (
    <>
      {groups.map(({ group, rows }) => (
        <Card key={group} style={{ paddingHorizontal: S.md }}>
          <T variant="label" style={{ color: C.gold }}>
            {group}
          </T>
          <Row style={styles.headRow}>
            <Text style={[styles.h, { flex: 1 }]}>Équipe</Text>
            {['J', 'G', 'N', 'P', '+/-', 'Pts'].map((h) => (
              <Text key={h} style={[styles.h, styles.cell]}>
                {h}
              </Text>
            ))}
          </Row>
          {rows.map((r, i) => (
            <Row key={r.team.id} style={styles.row}>
              <Row style={{ flex: 1 }}>
                <Text style={styles.rank}>{i + 1}</Text>
                <TeamDot color={r.team.color} size={8} />
                <T numberOfLines={1} style={{ fontWeight: '600', flexShrink: 1 }}>
                  {r.team.name}
                </T>
              </Row>
              {[r.played, r.won, r.drawn, r.lost, r.gf - r.ga].map((v, j) => (
                <Text key={j} style={[styles.v, styles.cell]}>
                  {j === 4 && v > 0 ? `+${v}` : v}
                </Text>
              ))}
              <Text style={[styles.v, styles.cell, { color: C.gold, fontWeight: '800' }]}>{r.points}</Text>
            </Row>
          ))}
        </Card>
      ))}
    </>
  );
}

/** Ouvre la fiche (et la carte) d'un joueur cité dans un tournoi. */
function openPlayer(p: { name: string; profile_id?: string | null }) {
  tap();
  router.push({ pathname: '/joueur/[id]', params: { id: p.profile_id ?? `n:${normName(p.name)}` } });
}

export function TeamsView({ b: all }: { b: TournamentBundle }) {
  const b = { ...all, teams: realTeams(all) };
  if (!b.teams.length) return <Empty title="Équipes pas encore révélées" text="Révélation en live sur Foot Sans Filtre." />;
  const rank = (g: string | null) => (g?.includes('Vainqueur') ? 0 : g === 'Finaliste' ? 1 : g === null ? 3 : 2);
  const sorted = [...b.teams].sort((x, y) => rank(x.group_name) - rank(y.group_name) || x.name.localeCompare(y.name));
  return (
    <>
      {sorted.map((t) => {
        const ps = b.players.filter((p) => p.team_id === t.id);
        return (
          <Card key={t.id}>
            <Row>
              <TeamDot color={t.color} size={14} />
              <T variant="h3">{t.name}</T>
              {t.group_name && (
                <T variant="small" style={{ color: C.muted, marginLeft: 'auto' }}>
                  {t.group_name}
                </T>
              )}
            </Row>
            {ps.map((p) => (
              <Pressable key={p.id} onPress={() => openPlayer(p)}>
                <Row style={{ paddingVertical: 2 }}>
                  {!!p.number && <Text style={styles.num}>{p.number}</Text>}
                  <Face name={p.name} id={p.profile_id} size={30} />
                  <T style={{ flex: 1 }}>{p.name}</T>
                  <Ionicons name="chevron-forward" size={14} color={C.faint} />
                </Row>
              </Pressable>
            ))}
            {!ps.length && (
              <T variant="small" style={{ color: C.muted }}>
                Effectif à venir
              </T>
            )}
          </Card>
        );
      })}
    </>
  );
}

/** Couleur de chaque trophée individuel. */
const AWARD_COLORS: Record<AwardCategory, string> = {
  soulier_or: '#E7B95F',
  mvp_finale: '#B98CF5',
  meilleur_gardien: '#4FC8D0',
  meilleur_defenseur: '#6C9BF2',
  meilleur_passeur: '#55CF95',
  meilleur_coach: '#C9CFD8',
};

const AWARD_ICONS: Record<AwardCategory, IconName> = {
  soulier_or: 'football',
  mvp_finale: 'star',
  meilleur_gardien: 'hand-left',
  meilleur_defenseur: 'shield',
  meilleur_passeur: 'git-merge',
  meilleur_coach: 'clipboard',
};

export function AwardsView({ b }: { b: TournamentBundle }) {
  const scorers = topScorers(b.goals, b.players);
  const teamOf = (pid: string) => {
    const p = b.players.find((x) => x.id === pid);
    return b.teams.find((t) => t.id === p?.team_id);
  };
  const declared = b.awards.some((a) => a.category === 'soulier_or');
  const soulier = declared ? null : scorers[0];
  const awards: { cat: AwardCategory; name: string; profileId?: string | null; team?: string; extra?: string }[] = [];
  if (soulier) {
    awards.push({
      cat: 'soulier_or',
      name: soulier.player.name,
      profileId: soulier.player.profile_id,
      team: teamOf(soulier.player.id)?.name,
      extra: `${soulier.goals} buts`,
    });
  }
  b.awards
    .filter((a) => declared || a.category !== 'soulier_or')
    .forEach((a) => {
      const p = b.players.find((x) => x.id === a.player_id);
      const team = teamOf(p?.id ?? '');
      if (p)
        awards.push({
          cat: a.category,
          name: p.name,
          profileId: p.profile_id,
          team: team && team.name !== OTHERS_TEAM ? team.name : undefined,
        });
    });

  const winner = b.teams.find((t) => t.id === b.tournament.winner_team_id);
  const champions = winner ? b.players.filter((p) => p.team_id === winner.id) : [];
  const year = b.tournament.date ? new Date(b.tournament.date).getFullYear() : null;
  return (
    <>
      {winner && (
        <View style={styles.champWrap}>
          <LinearGradient colors={['#4A3412', '#1C150A', '#0E0B06']} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }} style={styles.champ}>
            {/* Rayons dorés derrière le trophée */}
            <LinearGradient
              colors={['rgba(231,185,95,0.35)', 'rgba(231,185,95,0)']}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 1 }}
              style={styles.champGlow}
            />
            <Text style={styles.champStars}>★ ★ ★</Text>
            <CompIcon name={b.tournament.name} size={64} />
            <Text style={styles.champKicker}>CHAMPIONS</Text>
            <Text style={styles.champName} numberOfLines={2} adjustsFontSizeToFit>
              {winner.name}
            </Text>
            <Text style={styles.champEdition}>
              {[b.tournament.name.replace(/ FIFAC$/, ''), b.tournament.edition, year].filter(Boolean).join(' · ')}
            </Text>
            <View style={styles.champLine} />
            <View style={styles.champGrid}>
              {champions.map((p) => {
                const [first, ...rest] = p.name.trim().split(/\s+/);
                return (
                  <Pressable key={p.id} style={styles.champPlayer} onPress={() => openPlayer(p)}>
                    <View style={styles.champRing}>
                      <Face name={p.name} id={p.profile_id} size={54} />
                    </View>
                    <Text style={styles.champFirst} numberOfLines={1}>
                      {first}
                    </Text>
                    {!!rest.length && (
                      <Text style={styles.champLast} numberOfLines={1}>
                        {rest.join(' ').toUpperCase()}
                      </Text>
                    )}
                  </Pressable>
                );
              })}
            </View>
          </LinearGradient>
        </View>
      )}

      {awards.length > 0 && <SectionTitle>Trophées individuels</SectionTitle>}
      {!awards.length && !winner && <Empty icon="trophy-outline" title="Récompenses à venir" />}
      {/* Toutes les récompenses à la même taille, deux par ligne (la dernière centrée si elles sont impaires) */}
      <View style={styles.awardGrid}>
        {awards.map((a) => {
          const big = awards.length === 1;
          const color = AWARD_COLORS[a.cat];
          return (
            <Pressable
              key={a.cat + a.name}
              onPress={() => openPlayer({ name: a.name, profile_id: a.profileId })}
              style={[styles.award, { borderColor: `${color}66` }, big ? { width: '100%' } : { width: '48%' }]}>
              <LinearGradient colors={[`${color}38`, `${color}08`, 'transparent']} style={StyleSheet.absoluteFill} />
              <View style={[styles.awardIcon, { backgroundColor: `${color}26`, borderColor: `${color}88` }]}>
                <Ionicons name={AWARD_ICONS[a.cat]} size={18} color={color} />
              </View>
              <Text style={[styles.awardLabel, { color }]} numberOfLines={1} adjustsFontSizeToFit>
                {AWARD_LABELS[a.cat].toUpperCase()}
              </Text>
              <View style={[styles.awardRing, { borderColor: color }]}>
                <Face name={a.name} id={a.profileId} size={big ? 80 : 64} />
              </View>
              <T variant={big ? 'h2' : 'h3'} style={{ textAlign: 'center' }} numberOfLines={2}>
                {a.name}
              </T>
              {!!(a.team || a.extra) && (
                <T variant="small" style={{ color: C.muted, textAlign: 'center' }} numberOfLines={2}>
                  {[a.team, a.extra].filter(Boolean).join(' · ')}
                </T>
              )}
            </Pressable>
          );
        })}
      </View>
      {scorers.length > 0 && (
        <>
          <SectionTitle>Classement des buteurs</SectionTitle>
          <ScorersList scorers={scorers.slice(0, 10)} teamName={(id) => teamOf(id)?.name} />
        </>
      )}
    </>
  );
}

export function ScorersList({
  scorers,
  teamName,
}: {
  scorers: ReturnType<typeof topScorers>;
  teamName: (playerId: string) => string | undefined;
}) {
  return (
    <Card style={{ gap: S.md }}>
      {scorers.map((s, i) => (
        <Row key={s.player.id} style={{ justifyContent: 'space-between' }}>
          <Row style={{ flex: 1 }}>
            <Text style={[styles.rank, i === 0 && { color: C.gold }]}>{i + 1}</Text>
            <Face name={s.player.name} id={s.player.profile_id} size={32} />
            <View style={{ flex: 1 }}>
              <T style={{ fontWeight: '600' }}>{s.player.name}</T>
              <T variant="small" style={{ color: C.muted }}>
                {teamName(s.player.id) ?? ''}
              </T>
            </View>
          </Row>
          <Text style={styles.goals}>{s.goals}</Text>
        </Row>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  awardGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: '4%', rowGap: S.md },
  award: {
    alignItems: 'center',
    gap: 7,
    paddingVertical: S.lg,
    paddingHorizontal: S.sm,
    borderRadius: 18,
    borderWidth: 1,
    backgroundColor: C.card,
    overflow: 'hidden',
  },
  awardIcon: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  awardLabel: { fontSize: 11, fontWeight: '900', letterSpacing: 1.2 },
  awardRing: { borderWidth: 2, borderRadius: 99, padding: 3 },
  champWrap: { borderRadius: 22, padding: 1.5, backgroundColor: '#E7B95F' },
  champ: { borderRadius: 21, alignItems: 'center', paddingVertical: S.xl, paddingHorizontal: S.lg, gap: 6, overflow: 'hidden' },
  champGlow: {
    position: 'absolute',
    top: 0,
    left: '15%',
    right: '15%',
    height: 220,
    borderBottomLeftRadius: 200,
    borderBottomRightRadius: 200,
  },
  champStars: { color: '#E7B95F', fontSize: 14, letterSpacing: 6, marginBottom: 4 },
  champKicker: { color: '#E7B95F', fontSize: 13, fontWeight: '900', letterSpacing: 6, marginTop: 8 },
  champName: { color: '#FFF4DC', fontFamily: Fonts.serif, fontSize: 34, fontWeight: '700', textAlign: 'center' },
  champEdition: { color: '#C9B48A', fontSize: 13, fontWeight: '600', textAlign: 'center' },
  champLine: { width: 80, height: 2, backgroundColor: '#E7B95F', borderRadius: 1, marginVertical: S.md, opacity: 0.8 },
  champGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', rowGap: S.lg, columnGap: S.sm, alignSelf: 'stretch' },
  champPlayer: { width: '30%', alignItems: 'center', gap: 3 },
  champRing: { borderWidth: 2, borderColor: '#E7B95F', borderRadius: 99, padding: 2 },
  champFirst: { color: '#FFF4DC', fontSize: 14, fontWeight: '800' },
  champLast: { color: '#C9B48A', fontSize: 10.5, fontWeight: '700', letterSpacing: 0.8 },
  headRow: { borderBottomWidth: 1, borderBottomColor: C.border, paddingBottom: 6 },
  row: { paddingVertical: 4 },
  h: { color: C.faint, fontSize: 11, fontWeight: '700' },
  cell: { width: 30, textAlign: 'center' },
  v: { color: C.text, fontSize: 14, fontVariant: ['tabular-nums'] },
  rank: { color: C.muted, width: 18, fontWeight: '700', fontVariant: ['tabular-nums'] },
  num: { color: C.gold, width: 24, fontWeight: '800', fontVariant: ['tabular-nums'] },
  goals: { color: C.gold, fontSize: 20, fontWeight: '900', fontVariant: ['tabular-nums'] },
});

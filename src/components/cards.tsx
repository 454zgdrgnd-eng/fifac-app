import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { daysUntil, fmtDate, fmtTime } from '@/lib/api';
import { CATEGORY_LABELS, type Article, type Match, type Team, type Tournament } from '@/lib/types';
import { C, Fonts, S } from '@/constants/theme';
import { pagesOf } from '@/lib/journal-pages';
import { Card, Pill, Row, T, TeamDot } from './ui';
import { CompIcon } from './comp-icon';
import { PdfView } from './pdf-view';
import { LiveClock } from './live-clock';
import { UneCover } from './une-pages';
import { RegistrationBadge } from './registration-badge';

export function MatchStatusPill({ match }: { match: Match }) {
  if (match.status === 'en_direct') return <Pill label="En direct" color={C.live} dot />;
  if (match.status === 'termine') return <Pill label="Terminé" color={C.muted} />;
  // Sans horaire (poules tirées au sort) : son numéro dans l'ordre des matchs
  if (!match.kickoff) return <Pill label={match.seq ? `Match ${match.seq}` : 'À venir'} color={C.gold} />;
  return <Pill label={fmtTime(match.kickoff)} color={C.gold} />;
}

export function TournamentStatusPill({ t }: { t: Tournament }) {
  if (t.status === 'en_cours') return <Pill label="En cours" color={C.live} dot />;
  if (t.status === 'termine') return <Pill label="Terminé" color={C.muted} />;
  return <Pill label="À venir" color={C.gold} />;
}

export function MatchCard({ match, teams, href }: { match: Match; teams: Team[]; href?: string }) {
  const home = teams.find((t) => t.id === match.home_team_id);
  const away = teams.find((t) => t.id === match.away_team_id);
  const played = match.status !== 'a_venir';
  // Tirs au but : « 3–1 aux tirs au but » → le premier chiffre est pour l'équipe à domicile
  const pens = match.penalties?.match(/(\d+)\s*[–-]\s*(\d+)/);
  const homePens = pens ? Number(pens[1]) > Number(pens[2]) : false;
  const homeWin = played && (match.home_score > match.away_score || (match.home_score === match.away_score && !!pens && homePens));
  const awayWin = played && (match.away_score > match.home_score || (match.home_score === match.away_score && !!pens && !homePens));
  return (
    <Card chevron onPress={() => router.push((href ?? `/match/${match.id}`) as never)}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T variant="small" style={{ color: C.muted }}>
          {match.stage}
        </T>
        <Row style={{ gap: 8 }}>
          <LiveClock match={match} />
          <MatchStatusPill match={match} />
        </Row>
      </Row>
      <TeamLine name={home?.name ?? '?'} color={home?.color} score={played ? match.home_score : null} bold={homeWin} />
      <TeamLine name={away?.name ?? '?'} color={away?.color} score={played ? match.away_score : null} bold={awayWin} />
      {!!match.penalties && (
        <T variant="small" style={{ color: C.gold, textAlign: 'right' }}>
          {match.penalties}
        </T>
      )}
    </Card>
  );
}

function TeamLine({ name, color, score, bold }: { name: string; color?: string | null; score: number | null; bold: boolean }) {
  return (
    <Row style={{ justifyContent: 'space-between' }}>
      <Row>
        <TeamDot color={color} />
        <T variant="h3" style={{ fontWeight: bold ? '800' : '500', color: bold || score === null ? C.text : C.muted }}>
          {name}
        </T>
      </Row>
      <Text style={[styles.score, !bold && score !== null && { color: C.muted }]}>{score ?? '–'}</Text>
    </Row>
  );
}

export function TournamentCard({ t }: { t: Tournament }) {
  const d = daysUntil(t.date);
  return (
    <Card onPress={() => router.push(`/tournoi/${t.id}`)} link="Voir la compétition" gold={t.status !== 'termine'}>
      <Row style={{ justifyContent: 'space-between' }}>
        <TournamentStatusPill t={t} />
        <RegistrationBadge t={t} />
      </Row>
      <Row style={{ gap: S.md }}>
        <CompIcon name={t.name} size={48} />
        <View style={{ flex: 1 }}>
          <T variant="h2">{t.name}</T>
          {t.edition && <T style={{ color: C.gold, fontWeight: '600' }}>{t.edition}</T>}
        </View>
      </Row>
      <T variant="small" style={{ color: C.muted }}>
        {fmtDate(t.date)}
        {t.location ? ` · ${t.location}` : ''}
        {t.status === 'a_venir' && d !== null && d > 0 ? ` · J-${d}` : ''}
      </T>
    </Card>
  );
}

export function ArticleCard({
  a,
  big,
  counts,
  preview,
}: {
  a: Article;
  big?: boolean;
  counts?: { likes: number; comments: number };
  /** Aperçu dans le formulaire : pas de lien. */
  preview?: boolean;
}) {
  return (
    <Card onPress={preview ? undefined : () => router.push(`/article/${a.id}`)} link={preview ? undefined : big ? 'Lire le journal' : 'Lire'} style={{ gap: S.sm }}>
      {pagesOf(a)[0] ? (
        <UneCover source={pagesOf(a)[0]} height={big ? 360 : 200} />
      ) : a.pdf_url ? (
        big ? (
          <PdfView uri={a.pdf_url} style={{ height: 360, borderRadius: 8 }} />
        ) : (
          <Row>
            <Ionicons name="document-text" size={18} color={C.gold} />
            <Text style={styles.kicker}>Une en PDF</Text>
          </Row>
        )
      ) : null}
      <Row style={{ justifyContent: 'space-between' }}>
        <Text style={styles.kicker}>{CATEGORY_LABELS[a.category]}</Text>
        <T variant="small" style={{ color: C.faint }}>
          {fmtDate(a.published_at)}
        </T>
      </Row>
      <Text style={[styles.headline, big && { fontSize: 28, lineHeight: 33 }]}>{a.title}</Text>
      {a.subtitle && (
        <T variant="small" style={{ color: C.muted }} numberOfLines={big ? 3 : 2}>
          {a.subtitle}
        </T>
      )}
      {counts && (
        <Row style={{ gap: S.lg, marginTop: 2 }}>
          <Row style={{ gap: 4 }}>
            <Ionicons name="heart-outline" size={15} color={C.muted} />
            <T variant="small" style={{ color: C.muted }}>
              {counts.likes}
            </T>
          </Row>
          <Row style={{ gap: 4 }}>
            <Ionicons name="chatbubble-outline" size={14} color={C.muted} />
            <T variant="small" style={{ color: C.muted }}>
              {counts.comments}
            </T>
          </Row>
        </Row>
      )}
    </Card>
  );
}

export function Divider() {
  return <View style={{ height: 1, backgroundColor: C.border }} />;
}

const styles = StyleSheet.create({
  score: { color: C.text, fontSize: 22, fontWeight: '800', fontVariant: ['tabular-nums'], minWidth: 24, textAlign: 'right' },
  kicker: { color: C.gold, fontSize: 11, fontWeight: '800', letterSpacing: 1.4, textTransform: 'uppercase' },
  headline: { color: C.text, fontFamily: Fonts.serif, fontSize: 21, lineHeight: 26, fontWeight: '700' },
});

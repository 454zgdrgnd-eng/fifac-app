import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Card, Chips, DemoBanner, Empty, Loading, Row, Screen, Segmented, T, type IconName } from '@/components/ui';
import { SEASON } from '@/config';
import { C, R, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { backend } from '@/lib/backend';
import { getAllTime } from '@/lib/career';
import { displayName } from '@/lib/names';
import { fmtChance, getSeason, type SeasonPlayer } from '@/lib/season';
import type { SeasonAward } from '@/lib/types';

type Tab = 'ballon' | 'soulier' | 'main';
type BallonView = 'saison' | 'palmares' | 'general';

export default function Classements() {
  const params = useLocalSearchParams<{ tab?: Tab }>();
  const { data, loading, refresh, refreshing } = useLoad(getSeason);
  const [tab, setTab] = useState<Tab>(params.tab === 'soulier' || params.tab === 'main' ? params.tab : 'ballon');
  const [view, setView] = useState<BallonView>((params.tab as string) === 'saisons' ? 'palmares' : 'saison');
  const [why, setWhy] = useState(false);
  if (loading && !data) return <Loading />;
  if (!data) return <Empty title="Pas encore de classement" />;

  const open = (p: SeasonPlayer) => router.push({ pathname: '/joueur/[id]', params: { id: p.profileId ?? p.key } });

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <DemoBanner />
      <Segmented<Tab>
        value={tab}
        onChange={setTab}
        options={[
          { value: 'ballon', label: "Ballon d'Or" },
          { value: 'soulier', label: "Soulier d'or" },
          { value: 'main', label: "Main d'or" },
        ]}
      />
      <T variant="label">Saison {SEASON.label}</T>

      {tab === 'ballon' && (
        <>
          <Chips<BallonView>
            value={view}
            onChange={setView}
            options={[
              { value: 'saison', label: 'Saison' },
              { value: 'palmares', label: 'Années passées' },
              { value: 'general', label: 'Général' },
            ]}
          />
          {view === 'palmares' && <PastSeasons />}
          {view === 'general' && <AllTime onOpen={(id) => router.push({ pathname: '/joueur/[id]', params: { id } })} />}
          {view === 'saison' && (
            <>
              {data.ballonDor[0] && (
                <Leader
                  p={data.ballonDor[0]}
                  icon="trophy"
                  title="Favori au Ballon d'Or"
                  value={fmtChance(data.ballonDor[0].chance)}
                  sub={seasonLine(data.ballonDor[0], false)}
                  onPress={() => open(data.ballonDor[0])}
                />
              )}
              <Card style={{ gap: S.md }}>
                {data.ballonDor.slice(0, 15).map((p, i) => (
                  <ChanceRow key={p.key} rank={i + 1} p={p} chance={p.chance} onPress={() => open(p)} />
                ))}
                {!data.ballonDor.length && <T style={{ color: C.muted }}>Personne n&apos;est encore classé cette saison.</T>}
              </Card>
              <Pressable onPress={() => setWhy(!why)}>
                <Row>
                  <Ionicons name="information-circle-outline" size={18} color={C.gold} />
                  <T variant="small" style={{ color: C.gold }}>
                    Comment c&apos;est calculé ?
                  </T>
                </Row>
              </Pressable>
              {why && (
                <Card style={{ gap: 6 }}>
                  <T variant="small">
                    Chaque match et chaque tournoi rapportent des points : participation, victoires et nuls, clean sheets, buts, homme du
                    match, parcours (1er de poule, demi-finale, finale, titre), récompenses (Soulier d&apos;or, meilleur gardien, meilleur
                    défenseur, MVP de la finale) et sélections dans l&apos;équipe de la semaine.
                  </T>
                  <T variant="small" style={{ color: C.muted }}>
                    Les points servent au classement mais ne sont pas affichés. Les chances sont une estimation à l&apos;instant T : en
                    début de saison tout reste ouvert, et plus la saison avance, plus l&apos;avance au classement pèse. Le vrai Ballon
                    d&apos;Or sera voté en fin de saison.
                  </T>
                </Card>
              )}
            </>
          )}
        </>
      )}

      {tab === 'soulier' && (
        <>
          {data.soulierDor[0] && (
            <Leader
              p={data.soulierDor[0]}
              icon="football"
              title="En tête du Soulier d'or"
              value={`${data.soulierDor[0].goals} buts`}
              sub={`${data.soulierDor[0].matches} matchs`}
              onPress={() => open(data.soulierDor[0])}
            />
          )}
          <Card style={{ gap: S.sm }}>
            <Row style={styles.head}>
              <Text style={[styles.h, { flex: 1 }]}>Joueur</Text>
              <Text style={[styles.h, styles.cell]}>MJ</Text>
              <Text style={[styles.h, styles.cell]}>Moy.</Text>
              <Text style={[styles.h, styles.cell]}>Buts</Text>
            </Row>
            {data.soulierDor.slice(0, 20).map((p, i) => (
              <Pressable key={p.key} onPress={() => open(p)}>
                <Row style={{ paddingVertical: 4 }}>
                  <Text style={[styles.rank, i === 0 && { color: C.gold }]}>{i + 1}</Text>
                  <View style={{ flex: 1 }}>
                    <T style={{ fontWeight: '700' }}>{p.name}</T>
                    {!!p.team && (
                      <T variant="small" style={{ color: C.muted }}>
                        {p.team}
                      </T>
                    )}
                  </View>
                  <Text style={[styles.v, styles.cell]}>{p.matches}</Text>
                  <Text style={[styles.v, styles.cell]}>{p.matches ? (p.goals / p.matches).toFixed(1) : '–'}</Text>
                  <Text style={[styles.v, styles.cell, { color: C.gold, fontWeight: '900', fontSize: 18 }]}>{p.goals}</Text>
                </Row>
              </Pressable>
            ))}
            {!data.soulierDor.length &&
              (data.declaredSouliers.length ? (
                data.declaredSouliers.map((d, i) => (
                  <Row key={i} style={{ justifyContent: 'space-between', paddingVertical: 4 }}>
                    <View style={{ flex: 1 }}>
                      <T style={{ fontWeight: '800' }}>{d.name}</T>
                      <T variant="small" style={{ color: C.muted }}>
                        Soulier d&apos;or · {d.tournament}
                      </T>
                    </View>
                    <Ionicons name="football" size={20} color={C.gold} />
                  </Row>
                ))
              ) : (
                <T style={{ color: C.muted }}>Aucun but cette saison pour l&apos;instant.</T>
              ))}
          </Card>
        </>
      )}

      {tab === 'main' && (
        <>
          {data.mainDor[0] && (
            <Leader
              p={data.mainDor[0]}
              icon="hand-left"
              title="Favori à la Main d'or"
              value={fmtChance(data.mainDor[0].gloveChance)}
              sub=""
              onPress={() => open(data.mainDor[0])}
            />
          )}
          <Card style={{ gap: S.md }}>
            {data.mainDor.slice(0, 10).map((p, i) => (
              <ChanceRow key={p.key} rank={i + 1} p={p} chance={p.gloveChance} extra={p.team ?? 'Gardien'} onPress={() => open(p)} />
            ))}
            {!data.mainDor.length && <T style={{ color: C.muted }}>Pas encore de gardien classé.</T>}
          </Card>
          <T variant="small" style={{ color: C.muted }}>
            Compte dans la Main d&apos;or : les clean sheets en tant que gardien, les matchs où il a été le meilleur gardien, le titre de
            meilleur gardien d&apos;un tournoi et les sélections au poste de gardien dans l&apos;équipe de la semaine. Les points ne sont
            pas affichés.
          </T>
        </>
      )}
    </Screen>
  );
}

/** Ligne visible sous chaque joueur : buts et hommes du match seulement (le reste reste privé). */
function seasonLine(p: SeasonPlayer, withTeam = true) {
  const bits = [withTeam ? p.team : null];
  if (p.titles) bits.push(`🏆 ${p.titles}`);
  if (p.goals) bits.push(`${p.goals} but${p.goals > 1 ? 's' : ''}`);
  if (p.motm + p.mvpFinal) bits.push(`${p.motm + p.mvpFinal} HdM`);
  if (p.monthly) bits.push(`🏅 ${p.monthly} du mois`);
  return bits.filter(Boolean).join(' · ');
}

function AllTime({ onOpen }: { onOpen: (id: string) => void }) {
  const { data } = useLoad(getAllTime);
  if (!data) return <Loading />;
  if (!data.length) return <Empty icon="trophy-outline" title="Pas encore de palmarès" />;
  return (
    <>
      <Card style={{ gap: S.md }}>
        {data.slice(0, 30).map((c, i) => {
          const ballons = c.awards.filter((a) => /ballon d'or/i.test(a.label)).length;
          const line = [
            c.titles.length ? `🏆 ${c.titles.length} titre${c.titles.length > 1 ? 's' : ''}` : null,
            c.awards.length ? `${c.awards.length} récompense${c.awards.length > 1 ? 's' : ''}` : null,
            ballons ? `Ballon d'Or ×${ballons}` : null,
            c.podiums.length ? `${c.podiums.length} podium${c.podiums.length > 1 ? 's' : ''} du Ballon d'Or` : null,
          ]
            .filter(Boolean)
            .join(' · ');
          return (
            <Pressable key={c.profile.id} onPress={() => onOpen(c.profile.id)}>
              <Row>
                <Text style={[styles.rank, i < 3 && { color: C.gold }]}>{i + 1}</Text>
                <View style={{ flex: 1 }}>
                  <T style={{ fontWeight: i < 3 ? '900' : '700' }}>{c.profile.pseudo}</T>
                  <T variant="small" style={{ color: C.muted }}>
                    {line}
                  </T>
                </View>
                {i === 0 && <Ionicons name="trophy" size={20} color={C.gold} />}
              </Row>
            </Pressable>
          );
        })}
      </Card>
      <T variant="small" style={{ color: C.muted }}>
        Classement de tous les temps, toutes compétitions confondues : titres (Coupe du Monde, Ligue des Champions, autres tournois),
        Ballons d&apos;Or, récompenses de la saison et récompenses de tournoi. Les points servent au classement mais ne sont pas affichés.
      </T>
    </>
  );
}

function PastSeasons() {
  const { data } = useLoad(() => backend.list<SeasonAward>('season_awards', { order: { column: 'season', ascending: false } }));
  if (!data) return <Loading />;
  if (!data.length) return <Empty icon="trophy-outline" title="Pas encore de saison terminée" />;
  const seasons = [...new Set(data.map((s) => s.season))];
  return (
    <>
      {seasons.map((season) => {
        const rows = data.filter((s) => s.season === season);
        const podium = rows.filter((s) => s.rank).sort((a, b) => (a.rank ?? 9) - (b.rank ?? 9));
        const others = rows.filter((s) => !s.rank);
        return (
          <Card key={season} gold style={{ gap: S.md }}>
            <T variant="label" style={{ color: C.gold }}>
              Saison {season}
            </T>
            {podium.map((s) => (
              <Row key={s.id}>
                <Text style={[styles.big, { fontSize: s.rank === 1 ? 30 : 22, width: 34, color: s.rank === 1 ? C.gold : C.muted }]}>
                  {s.rank}
                </Text>
                <View style={{ flex: 1 }}>
                  <T variant={s.rank === 1 ? 'h2' : 'h3'}>{displayName(s.player_name)}</T>
                  {s.rank === 1 && (
                    <T variant="small" style={{ color: C.gold }}>
                      Ballon d&apos;Or
                    </T>
                  )}
                </View>
                {s.rank === 1 && <Ionicons name="trophy" size={24} color={C.gold} />}
              </Row>
            ))}
            {others.map((s) => (
              <Row key={s.id} style={{ justifyContent: 'space-between' }}>
                <T variant="small" style={{ color: C.muted }}>
                  {s.title}
                </T>
                <T style={{ fontWeight: '800' }}>{displayName(s.player_name)}</T>
              </Row>
            ))}
          </Card>
        );
      })}
    </>
  );
}

function Leader({
  p,
  icon,
  title,
  value,
  sub,
  onPress,
}: {
  p: SeasonPlayer;
  icon: IconName;
  title: string;
  value: string;
  sub: string;
  onPress: () => void;
}) {
  return (
    <Card gold onPress={onPress} style={{ padding: S.xl }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Row>
            <Ionicons name={icon} size={16} color={C.gold} />
            <T variant="label" style={{ color: C.gold }}>
              {title}
            </T>
          </Row>
          <T variant="h2">{p.name}</T>
          <T variant="small" style={{ color: C.muted }}>
            {[p.team, sub].filter(Boolean).join(' · ')}
          </T>
        </View>
        <Text style={styles.big}>{value}</Text>
      </Row>
    </Card>
  );
}

function ChanceRow({
  rank,
  p,
  chance,
  extra,
  onPress,
}: {
  rank: number;
  p: SeasonPlayer;
  chance: number;
  extra?: string;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={{ gap: 6 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Row style={{ flex: 1 }}>
          <Text style={[styles.rank, rank === 1 && { color: C.gold }]}>{rank}</Text>
          <View style={{ flex: 1 }}>
            <T style={{ fontWeight: '700' }} numberOfLines={1}>
              {p.name}
            </T>
            <T variant="small" style={{ color: C.muted }} numberOfLines={1}>
              {extra}
            </T>
          </View>
        </Row>
        <T style={{ color: C.gold, fontWeight: '900' }}>{fmtChance(chance)}</T>
      </Row>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${Math.max(2, chance)}%` }]} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  big: { color: C.gold, fontSize: 30, fontWeight: '900' },
  rank: { color: C.muted, width: 24, fontWeight: '800', fontVariant: ['tabular-nums'] },
  track: { height: 6, borderRadius: R.pill, backgroundColor: C.cardAlt, overflow: 'hidden', marginLeft: 24 },
  fill: { height: '100%', backgroundColor: C.gold, borderRadius: R.pill },
  head: { borderBottomWidth: 1, borderBottomColor: C.border, paddingBottom: 6, paddingLeft: 24 },
  h: { color: C.faint, fontSize: 11, fontWeight: '700' },
  cell: { width: 44, textAlign: 'center' },
  v: { color: C.text, fontSize: 14, fontVariant: ['tabular-nums'] },
});

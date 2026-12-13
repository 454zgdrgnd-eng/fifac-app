import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Face } from '@/components/face';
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
                  noTeam
                  onPress={() => open(data.ballonDor[0])}
                />
              )}
              <Card style={{ gap: S.md }}>
                {data.ballonDor.slice(0, 15).map((p, i) => (
                  <ChanceRow key={p.key} rank={i + 1} p={p} chance={p.chance} onPress={() => open(p)} />
                ))}
                {!data.ballonDor.length && <T style={{ color: C.muted }}>Personne n&apos;est encore classé cette saison.</T>}
              </Card>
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
              sub=""
              noTeam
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
                  <Face name={p.name} id={p.profileId ?? p.key} />
                  <View style={{ flex: 1 }}>
                    <T style={{ fontWeight: '700' }} numberOfLines={1}>
                      {p.name}
                    </T>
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
              noTeam
              onPress={() => open(data.mainDor[0])}
            />
          )}
          <Card style={{ gap: S.md }}>
            {data.mainDor.slice(0, 10).map((p, i) => (
              <ChanceRow key={p.key} rank={i + 1} p={p} chance={p.gloveChance} onPress={() => open(p)} />
            ))}
            {!data.mainDor.length && <T style={{ color: C.muted }}>Pas encore de gardien classé.</T>}
          </Card>
          {data.mainDor.some((p) => p.matches > 0) && (
            <Card style={{ gap: S.sm }}>
              <Row style={styles.head}>
                <Text style={[styles.h, { flex: 1 }]}>Gardien</Text>
                <Text style={[styles.h, styles.cellSm]}>MJ</Text>
                <Text style={[styles.h, styles.cellSm]}>CS</Text>
                <Text style={[styles.h, styles.cellSm]}>BE</Text>
                <Text style={[styles.h, styles.cellSm]}>Moy.</Text>
              </Row>
              {[...data.mainDor]
                .filter((p) => p.matches > 0)
                .sort((a, b) => b.cleanSheets - a.cleanSheets || a.conceded / a.matches - b.conceded / b.matches)
                .map((p, i) => (
                  <Pressable key={p.key} onPress={() => open(p)}>
                    <Row style={{ paddingVertical: 4 }}>
                      <Text style={[styles.rank, i === 0 && { color: C.gold }]}>{i + 1}</Text>
                      <Face name={p.name} id={p.profileId ?? p.key} size={24} />
                      <View style={{ flex: 1 }}>
                        <T style={{ fontWeight: '700' }} numberOfLines={1}>
                          {p.name}
                        </T>
                      </View>
                      <Text style={[styles.v, styles.cellSm]}>{p.matches}</Text>
                      <Text style={[styles.v, styles.cellSm, { color: C.gold, fontWeight: '900' }]}>{p.cleanSheets}</Text>
                      <Text style={[styles.v, styles.cellSm]}>{p.conceded}</Text>
                      <Text style={[styles.v, styles.cellSm]}>{(p.conceded / p.matches).toFixed(1)}</Text>
                    </Row>
                  </Pressable>
                ))}
              <T variant="small" style={{ color: C.faint }}>
                MJ : matchs joués · CS : clean sheets · BE : buts encaissés · Moy. : encaissés par match
              </T>
            </Card>
          )}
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
                <Face name={c.profile.pseudo} id={c.profile.id} />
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
                <Face name={s.player_name} id={s.profile_id} size={s.rank === 1 ? 40 : 30} />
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
                <Row>
                  <Face name={s.player_name} id={s.profile_id} size={24} />
                  <T style={{ fontWeight: '800' }}>{displayName(s.player_name)}</T>
                </Row>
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
  noTeam,
  onPress,
}: {
  p: SeasonPlayer;
  icon: IconName;
  title: string;
  value: string;
  sub: string | null;
  noTeam?: boolean;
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
          <Row style={{ marginTop: 4 }}>
            <Face name={p.name} id={p.profileId ?? p.key} size={40} />
            <T variant="h2" style={{ flex: 1 }} numberOfLines={1}>
              {p.name}
            </T>
          </Row>
          {!!(noTeam ? sub : [p.team, sub].filter(Boolean).join(' · ')) && (
            <T variant="small" style={{ color: C.muted }}>
              {noTeam ? sub : [p.team, sub].filter(Boolean).join(' · ')}
            </T>
          )}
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
          <Face name={p.name} id={p.profileId ?? p.key} />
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
  cellSm: { width: 32, textAlign: 'center' },
  cell: { width: 44, textAlign: 'center' },
  v: { color: C.text, fontSize: 14, fontVariant: ['tabular-nums'] },
});

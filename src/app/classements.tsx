import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Card, Chips, DemoBanner, Empty, Loading, Row, Screen, T, type IconName } from '@/components/ui';
import { BALLON_DOR_POINTS as P, SEASON } from '@/config';
import { C, R, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { backend } from '@/lib/backend';
import { fmtChance, getSeason, type SeasonPlayer } from '@/lib/season';
import type { SeasonAward } from '@/lib/types';

type Tab = 'ballon' | 'soulier' | 'main' | 'saisons';

export default function Classements() {
  const params = useLocalSearchParams<{ tab?: Tab }>();
  const { data, loading, refresh, refreshing } = useLoad(getSeason);
  const [tab, setTab] = useState<Tab>(params.tab ?? 'ballon');
  const [why, setWhy] = useState(false);
  if (loading && !data) return <Loading />;
  if (!data) return <Empty title="Pas encore de classement" />;

  const open = (p: SeasonPlayer) => router.push({ pathname: '/joueur/[id]', params: { id: p.profileId ?? p.key } });

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <DemoBanner />
      <Row style={{ justifyContent: 'space-between' }}>
        <T variant="label">Saison {SEASON.label}</T>
        <T variant="small" style={{ color: C.muted }}>
          {Math.round(data.progress * 100)} % de la saison jouée
        </T>
      </Row>
      <Chips<Tab>
        value={tab}
        onChange={setTab}
        options={[
          { value: 'ballon', label: "Ballon d'Or" },
          { value: 'soulier', label: "Soulier d'or" },
          { value: 'main', label: "Main d'or" },
          { value: 'saisons', label: 'Saisons passées' },
        ]}
      />

      {tab === 'ballon' && (
        <>
          {data.ballonDor[0] && <Leader p={data.ballonDor[0]} icon="trophy" title="Favori au Ballon d'Or" value={fmtChance(data.ballonDor[0].chance)} sub={`${data.ballonDor[0].points} pts`} onPress={() => open(data.ballonDor[0])} />}
          <Card style={{ gap: S.md }}>
            {data.ballonDor.slice(0, 15).map((p, i) => (
              <ChanceRow key={p.key} rank={i + 1} p={p} pts={p.points} chance={p.chance} onPress={() => open(p)} />
            ))}
            {!data.ballonDor.length && <T style={{ color: C.muted }}>Personne n&apos;a encore de points cette saison.</T>}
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
              {[
                [`Compétition remportée`, P.title],
                [`MVP de la finale`, P.mvpFinal],
                [`Autre récompense individuelle`, P.award],
                [`Homme du match`, P.motm],
                [`Sélection équipe de la semaine`, P.weekly],
                [`Homme du five`, P.weeklyStar],
                [`But en tournoi`, P.goal],
              ].map(([l, v]) => (
                <Row key={String(l)} style={{ justifyContent: 'space-between' }}>
                  <T variant="small">{l}</T>
                  <T variant="small" style={{ color: C.gold, fontWeight: '800' }}>
                    +{v} pts
                  </T>
                </Row>
              ))}
              <T variant="small" style={{ color: C.muted, marginTop: S.sm }}>
                Les chances sont une estimation à l&apos;instant T : en début de saison tout reste ouvert, et plus la saison avance, plus
                l&apos;avance au classement pèse. Le vrai Ballon d&apos;Or sera voté en fin de saison.
              </T>
            </Card>
          )}
        </>
      )}

      {tab === 'soulier' && (
        <>
          {data.soulierDor[0] && <Leader p={data.soulierDor[0]} icon="football" title="En tête du Soulier d'or" value={`${data.soulierDor[0].goals} buts`} sub={`${data.soulierDor[0].matches} matchs`} onPress={() => open(data.soulierDor[0])} />}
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

      {tab === 'saisons' && <PastSeasons />}

      {tab === 'main' && (
        <>
          {data.mainDor[0] && <Leader p={data.mainDor[0]} icon="hand-left" title="Favori à la Main d'or" value={fmtChance(data.mainDor[0].gloveChance)} sub={`${data.mainDor[0].cleanSheets} clean sheets`} onPress={() => open(data.mainDor[0])} />}
          <Card style={{ gap: S.md }}>
            {data.mainDor.slice(0, 10).map((p, i) => (
              <ChanceRow
                key={p.key}
                rank={i + 1}
                p={p}
                pts={Math.round(p.glovePoints)}
                chance={p.gloveChance}
                extra={`${p.cleanSheets} CS · ${p.conceded} encaissés · ${p.weeklyKeeper} éq. semaine`}
                onPress={() => open(p)}
              />
            ))}
            {!data.mainDor.length && <T style={{ color: C.muted }}>Pas encore de gardien classé.</T>}
          </Card>
          <T variant="small" style={{ color: C.muted }}>
            Points : clean sheet +4, meilleur gardien d&apos;un tournoi +10, équipe de la semaine au poste de gardien +3, homme du match +3,
            titre +3, but encaissé −0,5.
          </T>
        </>
      )}
    </Screen>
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
                <Text style={[styles.big, { fontSize: s.rank === 1 ? 30 : 22, width: 34, color: s.rank === 1 ? C.gold : C.muted }]}>{s.rank}</Text>
                <View style={{ flex: 1 }}>
                  <T variant={s.rank === 1 ? 'h2' : 'h3'}>{s.player_name}</T>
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
                <T style={{ fontWeight: '800' }}>{s.player_name}</T>
              </Row>
            ))}
          </Card>
        );
      })}
    </>
  );
}

function Leader({ p, icon, title, value, sub, onPress }: { p: SeasonPlayer; icon: IconName; title: string; value: string; sub: string; onPress: () => void }) {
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

function ChanceRow({ rank, p, pts, chance, extra, onPress }: { rank: number; p: SeasonPlayer; pts: number; chance: number; extra?: string; onPress: () => void }) {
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
              {extra ?? `${pts} pts`}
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

import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Face } from '@/components/face';
import { PlayerHighlight } from '@/components/player-highlight';
import { Card, Chips, DemoBanner, Empty, Loading, Row, Screen, Segmented, T, type IconName } from '@/components/ui';
import { SEASON } from '@/config';
import { C, R, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { backend } from '@/lib/backend';
import { displayName, normName } from '@/lib/names';
import { fmtChance, getSeason, type SeasonPlayer } from '@/lib/season';
import type { SeasonAward } from '@/lib/types';

type Tab = 'ballon' | 'soulier' | 'main';
type BallonView = 'saison' | 'palmares';

export default function Classements() {
  const params = useLocalSearchParams<{ tab?: Tab }>();
  const { data, loading, refresh, refreshing } = useLoad(getSeason);
  const [tab, setTab] = useState<Tab>(params.tab === 'soulier' || params.tab === 'main' ? params.tab : 'ballon');
  const [view, setView] = useState<BallonView>((params.tab as string) === 'saisons' ? 'palmares' : 'saison');
  if (loading && !data) return <Loading />;
  if (!data) return <Empty title="Pas encore de classement" />;

  const open = (p: SeasonPlayer) => router.push({ pathname: '/joueur/[id]', params: { id: p.profileId ?? p.key } });

  return (
    <Screen topInset refreshing={refreshing} onRefresh={refresh}>
      <T variant="h1">Classements</T>
      <DemoBanner />
      <Segmented<Tab>
        value={tab}
        onChange={setTab}
        options={[
          { value: 'ballon', label: "Ballon d'Or" },
          { value: 'main', label: 'Trophée Yashin' },
          { value: 'soulier', label: "Soulier d'or" },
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
            ]}
          />
          {view === 'palmares' && <PastSeasons />}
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
                  <ChanceRow key={p.key} rank={i + 1} p={p} chance={p.chance} extra={seasonLine(p, false)} onPress={() => open(p)} />
                ))}
                {!!data.ballonDor.length && <StatsLegend />}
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
            <T variant="label" style={{ color: C.gold }}>
              Classement des buteurs
            </T>
            <Row style={styles.head}>
              <Text style={[styles.h, { flex: 1 }]}>Joueur</Text>
              <Text style={[styles.h, styles.cell]}>Buts</Text>
              <Text style={[styles.h, styles.cell]}>MJ</Text>
              <Text style={[styles.h, styles.cell]}>Ratio</Text>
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
                  <Text style={[styles.v, styles.cell, { color: C.gold, fontWeight: '900', fontSize: 18 }]}>{p.goals}</Text>
                  <Text style={[styles.v, styles.cell]}>{p.matches}</Text>
                  <Text style={[styles.v, styles.cell]}>{p.matches ? (p.goals / p.matches).toFixed(1) : '–'}</Text>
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
            {!!data.soulierDor.length && (
              <Legend
                items={[
                  ['MJ', 'matchs joués'],
                  ['Ratio', 'buts par match'],
                ]}
              />
            )}
          </Card>
        </>
      )}

      {tab === 'main' && (
        <>
          {data.mainDor[0] && (
            <Leader
              p={data.mainDor[0]}
              icon="hand-left"
              title="Favori au Trophée Yashin"
              value={fmtChance(data.mainDor[0].gloveChance)}
              sub={keeperLine(data.mainDor[0])}
              noTeam
              onPress={() => open(data.mainDor[0])}
            />
          )}
          <Card style={{ gap: S.md }}>
            {data.mainDor.slice(0, 10).map((p, i) => (
              <ChanceRow key={p.key} rank={i + 1} p={p} chance={p.gloveChance} extra={keeperLine(p)} onPress={() => open(p)} />
            ))}
            {!!data.mainDor.length && <StatsLegend keeper />}
            {!data.mainDor.length && <T style={{ color: C.muted }}>Pas encore de gardien classé.</T>}
          </Card>
          {data.mainDor.some((p) => p.matches > 0) && (
            <Card style={{ gap: S.sm }}>
              <T variant="label" style={{ color: C.gold }}>
                Classement des gardiens
              </T>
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
              <Legend
                items={[
                  ['MJ', 'matchs joués'],
                  ['CS', 'clean sheets (matchs sans encaisser)'],
                  ['BE', 'buts encaissés'],
                  ['Moy.', 'buts encaissés par match'],
                ]}
              />
            </Card>
          )}
        </>
      )}
    </Screen>
  );
}

/**
 * Ligne visible sous chaque joueur : titres, buts, MOTM, équipes de la semaine, joueur du mois,
 * et clean sheets pour les gardiens. Défenseur et gardien du match restent privés.
 */
function seasonLine(p: SeasonPlayer, withTeam = true) {
  const bits = [withTeam ? p.team : null];
  if (p.titles) bits.push(`🏆 ${p.titles}`);
  if (p.goals) bits.push(`${p.goals} but${p.goals > 1 ? 's' : ''}`);
  if (p.isKeeper && p.cleanSheets) bits.push(`${p.cleanSheets} CS`);
  if (p.motm + p.mvpFinal) bits.push(`${p.motm + p.mvpFinal} MOTM`);
  if (p.weekly) bits.push(`${p.weekly} TOTW`);
  if (p.monthly) bits.push(`${p.monthly} POTM`);
  return bits.filter(Boolean).join(' · ');
}

/** Ligne d'un gardien (Trophée Yashin) : clean sheets, buts encaissés, MOTM, TOTW, gardien du mois. */
function keeperLine(p: SeasonPlayer) {
  const bits: string[] = [];
  if (p.titles) bits.push(`🏆 ${p.titles}`);
  if (p.matches) bits.push(`${p.cleanSheets} CS`, `${p.conceded} encaissé${p.conceded > 1 ? 's' : ''}`);
  if (p.motm + p.mvpFinal) bits.push(`${p.motm + p.mvpFinal} MOTM`);
  if (p.weekly) bits.push(`${p.weekly} TOTW`);
  if (p.monthly) bits.push(`${p.monthly} GOTM`);
  return bits.join(' · ');
}

function StatsLegend({ keeper }: { keeper?: boolean }) {
  return (
    <Legend
      items={
        keeper
          ? [
              ['CS', 'clean sheets (matchs sans encaisser)'],
              ['MOTM', 'homme du match'],
              ['TOTW', 'équipe de la semaine'],
              ['GOTM', 'gardien du mois'],
            ]
          : [
              ['MOTM', 'homme du match'],
              ['TOTW', 'équipe de la semaine'],
              ['POTM', 'joueur du mois'],
              ['CS', 'clean sheets (gardiens)'],
            ]
      }
    />
  );
}

/** Légende des abréviations : une par ligne. */
function Legend({ items }: { items: [string, string][] }) {
  return (
    <View style={{ gap: 2, marginTop: S.xs }}>
      {items.map(([abbr, meaning]) => (
        <T key={abbr} variant="small" style={{ color: C.faint }}>
          <Text style={{ fontWeight: '800', color: C.muted }}>{abbr}</Text> : {meaning}
        </T>
      ))}
    </View>
  );
}

function PastSeasons() {
  const { data } = useLoad(() => backend.list<SeasonAward>('season_awards', { order: { column: 'season', ascending: false } }));
  if (!data) return <Loading />;
  if (!data.length) return <Empty icon="trophy-outline" title="Pas encore de saison terminée" />;
  const seasons = [...new Set(data.map((s) => s.season))];
  const openAward = (s: SeasonAward) =>
    router.push({ pathname: '/joueur/[id]', params: { id: s.profile_id ?? `n:${normName(s.player_name)}` } });
  return (
    <>
      {seasons.map((season) => {
        const rows = data.filter((s) => s.season === season);
        const podium = rows.filter((s) => s.rank).sort((a, b) => (a.rank ?? 9) - (b.rank ?? 9));
        const others = rows.filter((s) => !s.rank);
        const at = (r: number) => podium.find((s) => s.rank === r);
        return (
          <View key={season} style={{ gap: S.md }}>
            <T variant="label" style={{ color: C.gold, textAlign: 'center' }}>
              Saison {season}
            </T>
            {!!podium.length && (
              <Card gold style={{ gap: S.sm, paddingBottom: 0, overflow: 'hidden' }}>
                <Row style={{ justifyContent: 'center', gap: 6 }}>
                  <Ionicons name="trophy" size={14} color={C.gold} />
                  <Text style={styles.podiumTitle}>BALLON D&apos;OR</Text>
                </Row>
                {/* Podium : 2e à gauche, 1er au centre (plus haut), 3e à droite */}
                <View style={styles.podium}>
                  {[2, 1, 3].map((r) => {
                    const s = at(r);
                    const first = r === 1;
                    return (
                      <Pressable key={r} style={styles.step} disabled={!s} onPress={() => s && openAward(s)}>
                        {s ? (
                          <>
                            {first && <Ionicons name="trophy" size={26} color={C.gold} />}
                            <Face name={s.player_name} id={s.profile_id} size={first ? 74 : 54} />
                            <Text style={[styles.podiumName, first && { fontSize: 16, color: C.text }]} numberOfLines={2}>
                              {displayName(s.player_name)}
                            </Text>
                          </>
                        ) : null}
                        <View style={[styles.block, { height: first ? 70 : r === 2 ? 48 : 34 }, first && { backgroundColor: C.gold }]}>
                          <Text style={[styles.blockNum, first && { color: C.bg }]}>{r}</Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              </Card>
            )}
            {!!others.length && (
              <View style={styles.awardGrid}>
                {others.map((s) => (
                  <Card key={s.id} onPress={() => openAward(s)} style={styles.award}>
                    <Row style={{ gap: 5, justifyContent: 'center' }}>
                      <Ionicons name={awardIcon(s.title)} size={14} color={C.gold} />
                      <Text style={styles.awardLabel} numberOfLines={2}>
                        {s.title.toUpperCase()}
                      </Text>
                    </Row>
                    <Face name={s.player_name} id={s.profile_id} size={58} />
                    <T variant="h3" style={{ textAlign: 'center' }} numberOfLines={2}>
                      {displayName(s.player_name)}
                    </T>
                  </Card>
                ))}
              </View>
            )}
          </View>
        );
      })}
    </>
  );
}

/** Icône d'une grande récompense de saison, d'après son nom. */
function awardIcon(title: string): IconName {
  const t = title.toLowerCase();
  if (t.includes('soulier')) return 'football';
  if (t.includes('yashin') || t.includes('gardien') || t.includes('main')) return 'hand-left';
  if (t.includes('défens') || t.includes('defens')) return 'shield';
  if (t.includes('passe')) return 'swap-horizontal';
  if (t.includes('coach') || t.includes('entraîn')) return 'clipboard';
  if (t.includes('espoir') || t.includes('révélation')) return 'sparkles';
  return 'medal';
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
  const line = noTeam ? sub : [p.team, sub].filter(Boolean).join(' · ');
  return (
    <PlayerHighlight label={title} icon={icon} name={p.name} id={p.profileId ?? p.key} value={value} sub={line || null} onPress={onPress} />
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
  podiumTitle: { color: C.gold, fontSize: 12, fontWeight: '900', letterSpacing: 1.6 },
  podium: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: S.sm, marginTop: S.sm },
  step: { flex: 1, alignItems: 'center', gap: 6 },
  podiumName: { color: C.muted, fontSize: 13, fontWeight: '800', textAlign: 'center' },
  block: {
    alignSelf: 'stretch',
    marginTop: 4,
    backgroundColor: C.cardAlt,
    borderTopLeftRadius: R.sm,
    borderTopRightRadius: R.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  blockNum: { color: C.text, fontSize: 22, fontWeight: '900' },
  awardGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: '4%', rowGap: S.md },
  award: { width: '48%', alignItems: 'center', gap: 6, paddingVertical: S.lg, paddingHorizontal: S.sm },
  awardLabel: { color: C.gold, fontSize: 10, fontWeight: '900', letterSpacing: 1, textAlign: 'center', flexShrink: 1 },
  rank: { color: C.muted, width: 24, fontWeight: '800', fontVariant: ['tabular-nums'] },
  track: { height: 6, borderRadius: R.pill, backgroundColor: C.cardAlt, overflow: 'hidden', marginLeft: 24 },
  fill: { height: '100%', backgroundColor: C.gold, borderRadius: R.pill },
  head: { borderBottomWidth: 1, borderBottomColor: C.border, paddingBottom: 6, paddingLeft: 24 },
  h: { color: C.faint, fontSize: 11, fontWeight: '700' },
  cellSm: { width: 32, textAlign: 'center' },
  cell: { width: 44, textAlign: 'center' },
  v: { color: C.text, fontSize: 14, fontVariant: ['tabular-nums'] },
});

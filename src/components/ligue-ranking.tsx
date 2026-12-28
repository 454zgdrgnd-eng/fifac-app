import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { Face } from '@/components/face';
import { PlayerHighlight } from '@/components/player-highlight';
import { Legend } from '@/components/season-lines';
import { Card, Chips, Loading, Row, T } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { getLigueSeason } from '@/lib/ligue';

type View_ = 'pichichi' | 'mur' | 'bilan';

/** Onglet « FIFAC League » des classements : le meilleur buteur, le meilleur gardien et le bilan des joueurs. */
export function LigueRanking() {
  const { data } = useLoad(getLigueSeason);
  const [view, setView] = useState<View_>('pichichi');
  if (!data) return <Loading />;
  const open = (id: string) => router.push({ pathname: '/joueur/[id]', params: { id } });

  if (!data.nights) {
    const d = data.nextOfficial ? new Date(data.nextOfficial) : null;
    return (
      <Card gold style={{ alignItems: 'center', gap: S.sm, paddingVertical: S.xl }}>
        <Text style={{ fontSize: 36 }}>⚽</Text>
        <T variant="h2" style={{ textAlign: 'center' }}>
          La FIFAC League démarre bientôt
        </T>
        <T style={{ color: C.muted, textAlign: 'center' }}>
          {d
            ? `Premier five officiel le ${d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })} : le classement démarre ce jour-là.`
            : 'Le classement démarre au premier five officiel.'}
        </T>
        <T variant="small" style={{ color: C.faint, textAlign: 'center' }}>
          À chaque five officiel : des équipes, des matchs, et ici le meilleur buteur, le meilleur gardien et le bilan de chaque joueur.
        </T>
      </Card>
    );
  }

  return (
    <>
      <T variant="small" style={{ color: C.muted }}>
        Le championnat des fives officiels : à chaque five, des équipes, des matchs et un classement.
        {` ${data.nights} five${data.nights > 1 ? 's' : ''} officiel${data.nights > 1 ? 's' : ''} joué${data.nights > 1 ? 's' : ''}.`}
      </T>
      <Chips<View_>
        value={view}
        onChange={setView}
        options={[
          { value: 'pichichi', label: 'Meilleur buteur' },
          { value: 'mur', label: 'Meilleur gardien' },
          { value: 'bilan', label: 'Bilan' },
        ]}
      />

      {view === 'pichichi' && (
        <>
          {data.pichichi[0] && (
            <PlayerHighlight
              label="En tête des buteurs"
              icon="flame"
              name={data.pichichi[0].name}
              id={data.pichichi[0].key}
              value={`${data.pichichi[0].goals} buts`}
              sub={`${data.pichichi[0].matches} matchs`}
              onPress={() => open(data.pichichi[0].key)}
            />
          )}
          <Card style={{ gap: S.sm }}>
            <T variant="label" style={{ color: C.gold }}>
              Meilleur buteur de la FIFAC League
            </T>
            <Row style={styles.head}>
              <Text style={[styles.h, { flex: 1 }]}>Joueur</Text>
              <Text style={[styles.h, styles.cell]}>Buts</Text>
              <Text style={[styles.h, styles.cell]}>MJ</Text>
              <Text style={[styles.h, styles.cell]}>Ratio</Text>
            </Row>
            {data.pichichi.map((p, i) => (
              <Pressable key={p.key} onPress={() => open(p.key)}>
                <Row style={{ paddingVertical: 4 }}>
                  <Text style={[styles.rank, i === 0 && { color: C.gold }]}>{i + 1}</Text>
                  <Face name={p.name} id={p.key} />
                  <T style={{ fontWeight: '700', flex: 1 }} numberOfLines={1}>
                    {p.name}
                  </T>
                  <Text style={[styles.v, styles.cell, { color: C.gold, fontWeight: '900', fontSize: 18 }]}>{p.goals}</Text>
                  <Text style={[styles.v, styles.cell]}>{p.matches}</Text>
                  <Text style={[styles.v, styles.cell]}>{p.matches ? (p.goals / p.matches).toFixed(1) : '–'}</Text>
                </Row>
              </Pressable>
            ))}
            {!data.pichichi.length && <T style={{ color: C.muted }}>Aucun but en FIFAC League pour l&apos;instant.</T>}
            {!!data.pichichi.length && (
              <Legend
                items={[
                  ['MJ', 'matchs joués en FIFAC League'],
                  ['Ratio', 'buts par match'],
                ]}
              />
            )}
          </Card>
        </>
      )}

      {view === 'mur' && (
        <>
          {data.mur[0] && (
            <PlayerHighlight
              label="En tête des gardiens"
              icon="hand-left"
              name={data.mur[0].name}
              id={data.mur[0].key}
              value={`${data.mur[0].cleanSheets} clean sheet${data.mur[0].cleanSheets > 1 ? 's' : ''}`}
              sub={`${(data.mur[0].conceded / data.mur[0].matches).toFixed(1)} but encaissé par match`}
              onPress={() => open(data.mur[0].key)}
            />
          )}
          <Card style={{ gap: S.sm }}>
            <T variant="label" style={{ color: C.gold }}>
              Meilleur gardien de la FIFAC League
            </T>
            <Row style={styles.head}>
              <Text style={[styles.h, { flex: 1 }]}>Gardien</Text>
              <Text style={[styles.h, styles.cellSm]}>MJ</Text>
              <Text style={[styles.h, styles.cellSm]}>CS</Text>
              <Text style={[styles.h, styles.cellSm]}>BE</Text>
              <Text style={[styles.h, styles.cellSm]}>Moy.</Text>
            </Row>
            {data.mur.map((p, i) => (
              <Pressable key={p.key} onPress={() => open(p.key)}>
                <Row style={{ paddingVertical: 4 }}>
                  <Text style={[styles.rank, i === 0 && { color: C.gold }]}>{i + 1}</Text>
                  <Face name={p.name} id={p.key} size={24} />
                  <T style={{ fontWeight: '700', flex: 1 }} numberOfLines={1}>
                    {p.name}
                  </T>
                  <Text style={[styles.v, styles.cellSm]}>{p.matches}</Text>
                  <Text style={[styles.v, styles.cellSm, { color: C.gold, fontWeight: '900' }]}>{p.cleanSheets}</Text>
                  <Text style={[styles.v, styles.cellSm]}>{p.conceded}</Text>
                  <Text style={[styles.v, styles.cellSm]}>{(p.conceded / p.matches).toFixed(1)}</Text>
                </Row>
              </Pressable>
            ))}
            {!data.mur.length && <T style={{ color: C.muted }}>Pas encore de gardien classé.</T>}
            {!!data.mur.length && (
              <Legend
                items={[
                  ['MJ', 'matchs dans les buts'],
                  ['CS', 'clean sheets (matchs sans encaisser)'],
                  ['BE', 'buts encaissés'],
                  ['Moy.', 'buts encaissés par match'],
                ]}
              />
            )}
          </Card>
          <T variant="small" style={{ color: C.faint }}>
            Seuls les gardiens désignés comptent : une équipe sans gardien fixe ne donne de clean sheet à personne.
          </T>
        </>
      )}

      {view === 'bilan' && (
        <>
          {data.bilan[0] && (
            <PlayerHighlight
              label="Le plus de victoires"
              icon="trophy"
              name={data.bilan[0].name}
              id={data.bilan[0].key}
              value={`${data.bilan[0].won} victoire${data.bilan[0].won > 1 ? 's' : ''}`}
              sub={`${data.bilan[0].matches} matchs · ${data.bilan[0].fivesWon} five${data.bilan[0].fivesWon > 1 ? 's' : ''} gagné${data.bilan[0].fivesWon > 1 ? 's' : ''}`}
              onPress={() => open(data.bilan[0].key)}
            />
          )}
          <Card style={{ gap: S.sm }}>
            <T variant="label" style={{ color: C.gold }}>
              Bilan des joueurs
            </T>
            <Row style={styles.head}>
              <Text style={[styles.h, { flex: 1 }]}>Joueur</Text>
              <Text style={[styles.h, styles.cellSm]}>MJ</Text>
              <Text style={[styles.h, styles.cellSm]}>G</Text>
              <Text style={[styles.h, styles.cellSm]}>N</Text>
              <Text style={[styles.h, styles.cellSm]}>P</Text>
              <Text style={[styles.h, styles.cellSm]}>🏆</Text>
            </Row>
            {data.bilan.map((p, i) => (
              <Pressable key={p.key} onPress={() => open(p.key)}>
                <Row style={{ paddingVertical: 4 }}>
                  <Text style={[styles.rank, i === 0 && { color: C.gold }]}>{i + 1}</Text>
                  <T style={{ fontWeight: '700', flex: 1 }} numberOfLines={1}>
                    {p.name}
                  </T>
                  <Text style={[styles.v, styles.cellSm]}>{p.matches}</Text>
                  <Text style={[styles.v, styles.cellSm, { color: C.text, fontWeight: '900' }]}>{p.won}</Text>
                  <Text style={[styles.v, styles.cellSm]}>{p.drawn}</Text>
                  <Text style={[styles.v, styles.cellSm, { color: C.muted }]}>{p.lost}</Text>
                  <Text style={[styles.v, styles.cellSm, { color: C.gold, fontWeight: '900' }]}>{p.fivesWon}</Text>
                </Row>
              </Pressable>
            ))}
            <Legend
              items={[
                ['MJ', 'matchs joués en FIFAC League'],
                ['G / N / P', 'matchs gagnés, nuls, perdus'],
                ['🏆', 'fives gagnés (son équipe finit 1re du five)'],
              ]}
            />
          </Card>
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  rank: { color: C.muted, width: 24, fontWeight: '800', fontVariant: ['tabular-nums'] },
  head: { borderBottomWidth: 1, borderBottomColor: C.border, paddingBottom: 6, paddingLeft: 24 },
  h: { color: C.faint, fontSize: 11, fontWeight: '700' },
  cellSm: { width: 32, textAlign: 'center' },
  cell: { width: 44, textAlign: 'center' },
  v: { color: C.text, fontSize: 14, fontVariant: ['tabular-nums'] },
});

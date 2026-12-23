import { StyleSheet, Text, View, Pressable } from 'react-native';

import { C, R, S } from '@/constants/theme';
import { fmtChance, type SeasonPlayer } from '@/lib/season';

import { CompGlyph, compKind, type CompKind } from './comp-icon';
import { Face } from './face';
import { Row, T } from './ui';

/**
 * Ligne visible sous chaque joueur : titres, buts, MOTM, équipes de la semaine, joueur du mois,
 * et clean sheets pour les gardiens. Défenseur et gardien du match restent privés.
 */
export function seasonLine(p: SeasonPlayer, withTeam = true, withTitles = true) {
  const bits = [withTeam ? p.team : null];
  if (withTitles && p.titles) bits.push(titlesText(p));
  if (p.goals) bits.push(`${p.goals} but${p.goals > 1 ? 's' : ''}`);
  if (p.isKeeper && p.cleanSheets) bits.push(`${p.cleanSheets} CS`);
  if (p.motm + p.mvpFinal) bits.push(`${p.motm + p.mvpFinal} MOTM`);
  if (p.weekly) bits.push(`${p.weekly} TOTW`);
  if (p.monthly) bits.push(`${p.monthly} POTM`);
  return bits.filter(Boolean).join(' · ');
}

/** Ligne d'un gardien (Main d'or) : clean sheets, buts encaissés, MOTM, TOTW, gardien du mois. */
export function keeperLine(p: SeasonPlayer, withTitles = true) {
  const bits: string[] = [];
  if (withTitles && p.titles) bits.push(titlesText(p));
  if (p.matches) bits.push(`${p.cleanSheets} CS`, `${p.conceded} encaissé${p.conceded > 1 ? 's' : ''}`);
  if (p.motm + p.mvpFinal) bits.push(`${p.motm + p.mvpFinal} MOTM`);
  if (p.weekly) bits.push(`${p.weekly} TOTW`);
  if (p.monthly) bits.push(`${p.monthly} GOTM`);
  return bits.join(' · ');
}

const ABBR: Record<CompKind, string> = { cdm: 'CDM', ldc: 'LDC', euro: 'EURO', copa: 'COPA', huit: '8V8', autre: '' };

/** Abréviation d'une compétition : Coupe du Monde = CDM, Ligue des Champions = LDC… */
export function compAbbr(name: string) {
  const k = compKind(name);
  return (
    ABBR[k] ||
    name
      .split(/\s+/)
      .filter((w) => w.length > 2)
      .map((w) => w[0].toUpperCase())
      .join('')
      .slice(0, 4) ||
    'TITRE'
  );
}

/** Titres de la saison regroupés par compétition : [{ CDM, 2 }, …]. */
export function titleGroups(p: SeasonPlayer) {
  const names = p.titleComps?.length ? p.titleComps : Array.from({ length: p.titles }, () => 'Titre');
  const groups: { kind: CompKind; abbr: string; n: number }[] = [];
  names.forEach((name) => {
    const abbr = compAbbr(name);
    const g = groups.find((x) => x.abbr === abbr);
    if (g) g.n++;
    else groups.push({ kind: compKind(name), abbr, n: 1 });
  });
  return groups;
}

const titlesText = (p: SeasonPlayer) =>
  titleGroups(p)
    .map((g) => (g.n > 1 ? `${g.abbr} ×${g.n}` : g.abbr))
    .join(' · ');

/** Les titres avec l'icône de chaque compétition (celle de la page Saison) et son abréviation. */
export function TitleBadges({ p }: { p: SeasonPlayer }) {
  if (!p.titles) return null;
  return (
    <Row style={{ gap: 6, flexWrap: 'wrap' }}>
      {titleGroups(p).map((g) => (
        <View key={g.abbr} style={styles.badge}>
          <CompGlyph kind={g.kind} size={14} color={C.gold} />
          <Text style={styles.badgeTxt}>{g.n > 1 ? `${g.abbr} ×${g.n}` : g.abbr}</Text>
        </View>
      ))}
    </Row>
  );
}

export function StatsLegend({ keeper }: { keeper?: boolean }) {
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
export function Legend({ items }: { items: [string, string][] }) {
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

/** Ligne avec la chance de gagner (page du Président seulement). */
export function ChanceRow({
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
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: R.pill,
    borderWidth: 1,
    borderColor: C.gold,
    backgroundColor: C.goldSoft,
  },
  badgeTxt: { color: C.gold, fontSize: 11, fontWeight: '900', letterSpacing: 0.5 },
  rank: { color: C.muted, width: 24, fontWeight: '800', fontVariant: ['tabular-nums'] },
  track: { height: 6, borderRadius: R.pill, backgroundColor: C.cardAlt, overflow: 'hidden', marginLeft: 24 },
  fill: { height: '100%', backgroundColor: C.gold, borderRadius: R.pill },
});

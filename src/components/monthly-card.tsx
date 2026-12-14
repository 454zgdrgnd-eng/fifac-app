import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { C, Fonts, R, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { useState } from 'react';
import { Chips } from './ui';
import { findCareer, getCareersCached } from '@/lib/career';
import { monthLabel } from '@/lib/player-photo';
import type { MonthlyAward } from '@/lib/types';
import { LockedCard } from './fut-card';
import { PersonCard } from './person-card';

const TYPE = { joueur: 'joueur_mois', gardien: 'gardien_mois' } as const;
const LABEL = { joueur: 'Joueur du mois', gardien: 'Gardien du mois' } as const;
const ICON = { joueur: 'star', gardien: 'hand-left' } as const;

/** Largeur d'une des deux cartes côte à côte dans le cadre (écran − marges − cadre − espace). */
function useHalf() {
  const { width } = useWindowDimensions();
  return Math.floor((Math.min(width, 520) - 2 * S.lg - 2 * S.md - S.sm) / 2);
}

/** Couleur d'accent de chaque trophée du mois (claire, pour se lire sur fond sombre). */
const ACCENT = { joueur: '#7FA8FF', gardien: '#B59CFF' } as const;

/**
 * Joueur et gardien du mois : sa carte FUT (POTM / GOTM), son prénom et son nom,
 * et sa phrase entre guillemets (« Rayan Wehbi a dit : … »).
 */
export function MonthlyCard({ awards }: { awards: MonthlyAward[]; compact?: boolean }) {
  const careers = useLoad(getCareersCached);
  const { width } = useWindowDimensions();
  const cardW = Math.min(150, Math.floor((Math.min(width, 520) - 2 * S.lg) * 0.4));
  if (!awards.length) return null;
  const list = (['joueur', 'gardien'] as const).map((c) => awards.find((a) => a.category === c)).filter(Boolean) as MonthlyAward[];
  const period = monthLabel(awards[0].month);
  return (
    <View style={{ gap: S.md }}>
      {list.map((a) => {
        const c = careers.data ? findCareer(careers.data, { name: a.name, profile_id: a.profile_id }) : null;
        const full = c?.cardName ?? a.name;
        const accent = ACCENT[a.category];
        return (
          <View key={a.id} style={[styles.spot, { borderColor: accent + '55' }]}>
            <Text style={[styles.kicker, { color: accent }]}>
              {LABEL[a.category].toUpperCase()} · {period.toUpperCase()}
            </Text>
            <View style={styles.spotRow}>
              {careers.data ? (
                <PersonCard
                  careers={careers.data}
                  name={a.name}
                  profileId={a.profile_id}
                  photo={a.photo_url}
                  typeId={TYPE[a.category]}
                  period={period}
                  width={cardW}
                />
              ) : (
                <View style={{ width: cardW, height: (cardW * 420) / 300 }} />
              )}
              <View style={{ flex: 1, gap: S.sm }}>
                <Text style={styles.full} numberOfLines={3} adjustsFontSizeToFit minimumFontScale={0.7}>
                  {full}
                </Text>
                {!!a.note && <Text style={styles.noteL}>{a.note}</Text>}
                {!!a.quote && (
                  <View style={[styles.quoteBox, { borderLeftColor: accent }]}>
                    <Text style={[styles.said, { color: accent }]}>{full} a dit :</Text>
                    <Text style={styles.quote}>
                      <Text style={[styles.guill, { color: accent }]}>« </Text>
                      {a.quote}
                      <Text style={[styles.guill, { color: accent }]}> »</Text>
                    </Text>
                  </View>
                )}
              </View>
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** En attendant le premier vote : les deux cartes du mois, encore à débloquer. */
export function MonthlyPlaceholder({ note }: { note?: string } = {}) {
  const w = useHalf();
  const now = new Date();
  const month = now.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  const next = new Date(now.getFullYear(), now.getMonth() + 1, 1).toLocaleDateString('fr-FR', { month: 'long' });
  return (
    <View style={[styles.wrap, { borderColor: C.border }]}>
      <Text style={styles.month}>{month.toUpperCase()}</Text>
      <View style={styles.row}>
        {(['joueur', 'gardien'] as const).map((c) => (
          <LockedCard key={c} title={LABEL[c]} icon={ICON[c]} width={w} label="À venir" />
        ))}
      </View>
      <Text style={styles.note}>{note ?? `Dévoilés début ${next}`}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: C.card, borderRadius: R.md, borderWidth: 1, borderColor: C.gold, padding: S.md, gap: S.md },
  month: { color: C.gold, fontSize: 12, fontWeight: '800', letterSpacing: 2, textAlign: 'center' },
  row: { flexDirection: 'row', gap: S.sm, justifyContent: 'center' },
  note: { color: C.muted, fontSize: 12, textAlign: 'center' },
  spot: { backgroundColor: C.card, borderRadius: R.md, borderWidth: 1, padding: S.md, gap: S.md },
  kicker: { fontSize: 11, fontWeight: '900', letterSpacing: 1.6 },
  spotRow: { flexDirection: 'row', gap: S.md, alignItems: 'center' },
  full: { color: C.text, fontSize: 22, fontWeight: '900', letterSpacing: -0.3, lineHeight: 25 },
  noteL: { color: C.muted, fontSize: 12 },
  quoteBox: { borderLeftWidth: 2, paddingLeft: S.sm, gap: 2, marginTop: 2 },
  said: { fontSize: 11, fontWeight: '800', letterSpacing: 0.3 },
  quote: { color: C.text, fontFamily: Fonts.serif, fontStyle: 'italic', fontSize: 16, lineHeight: 21 },
  guill: { fontFamily: Fonts.serif, fontSize: 18, fontWeight: '700', fontStyle: 'normal' },
});

const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

/**
 * Joueurs du mois, mois par mois : « Décembre (en cours) », « Novembre », « Octobre »…
 * S'ouvre sur le mois en cours s'il a déjà ses joueurs, sinon sur le dernier mois récompensé.
 */
export function MonthlyBrowser({ awards }: { awards: MonthlyAward[] }) {
  const current = monthKey(new Date());
  const months = [...new Set([current, ...awards.map((a) => a.month)])].sort((a, b) => b.localeCompare(a));
  const has = (m: string) => awards.some((a) => a.month === m);
  const [picked, setPicked] = useState<string | null>(null);
  const month = picked ?? (has(current) ? current : (months.find(has) ?? current));
  const year = new Date().getFullYear();
  const label = (m: string) => {
    const [y, mo] = m.split('-').map(Number);
    const name = new Date(y, mo - 1, 1).toLocaleDateString('fr-FR', { month: 'long' });
    const cap = name.charAt(0).toUpperCase() + name.slice(1);
    return `${cap}${y !== year ? ` ${y}` : ''}${m === current ? ' · en cours' : ''}`;
  };
  const list = awards.filter((a) => a.month === month);
  return (
    <View style={{ gap: S.md }}>
      {months.length > 1 && <Chips value={month} onChange={setPicked} options={months.map((m) => ({ value: m, label: label(m) }))} />}
      {list.length ? (
        <MonthlyCard awards={list} />
      ) : (
        <MonthlyPlaceholder note={month === current ? 'Le mois est en cours : dévoilés à la fin du mois' : undefined} />
      )}
    </View>
  );
}

import { Image } from 'expo-image';
import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { CareerCard } from '@/components/fut-card';
import { Chips, DemoBanner, Empty, Loading, MAX_WIDTH, Row, Screen, T } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { backend } from '@/lib/backend';
import { TEMPLATES } from '@/lib/card-templates';
import { getCareersCached, type Career } from '@/lib/career';
import { CARD_KINDS, currentSeason, FAMILIES, isPermanent, KIND_ORDER, type CardKind, type CardSeason, type EarnedCard } from '@/lib/cards';
import { tap } from '@/lib/haptics';

type Period = 'saison' | 'passees' | 'tout';
/** Une carte de la collection : le joueur, sa carte (null = carte de base), combien il en a de ce type. */
type Entry = { c: Career; card: EarnedCard | null; count: number; at: string };

/** Rubrique « Carte Or » : la carte de base de chacun (or, ou Président / Orga / Arbitre selon son rôle). */
const BASE_KINDS: CardKind[] = ['base', 'president', 'orga', 'arbitre'];
const HIDDEN: CardKind[] = ['president', 'orga', 'arbitre']; // pas de rubrique à part : ils sont dans Carte Or

/**
 * Collection FIFAC : tous les types de cartes, rangés par famille.
 * On touche un type pour voir les cartes de toute la communauté (×2, ×3… pour ceux qui en ont plusieurs).
 * Un type que personne n'a encore débloqué reste caché.
 */
export default function Collection() {
  const { data } = useLoad(async () => {
    const [careers, seasons] = await Promise.all([
      getCareersCached(),
      backend.list<CardSeason>('card_seasons').catch(() => [] as CardSeason[]),
    ]);
    return { careers, seasons };
  });
  const [open, setOpen] = useState<CardKind | null>(null);
  const [period, setPeriod] = useState<Period>('saison');
  const { width } = useWindowDimensions();
  if (!data) return <Loading />;

  const season = currentSeason(data.seasons);
  const inner = Math.min(width, MAX_WIDTH) - 2 * S.lg;
  const tileW = Math.floor((inner - S.md) / 2);

  // Toutes les cartes de chaque type (toutes saisons), un joueur = une entrée
  const entries = (kind: CardKind, p: Period): Entry[] => {
    if (kind === 'base') return data.careers.map((c) => ({ c, card: null, count: 1, at: '' })).sort((a, b) => b.c.rating - a.c.rating);
    const keep = (x: EarnedCard) =>
      x.kind === kind &&
      (p === 'tout' || isPermanent(kind) || !season || (p === 'saison' ? x.season === season.id : x.season !== season.id));
    return data.careers
      .map((c): Entry | null => {
        const mine = c.allCards.filter(keep).sort((a, b) => (a.at < b.at ? 1 : -1));
        return mine.length ? { c, card: mine[0], count: mine.length, at: mine[0].at } : null;
      })
      .filter((e): e is Entry => !!e)
      .sort((a, b) => b.count - a.count || (b.card?.rating ?? b.c.rating) - (a.card?.rating ?? a.c.rating));
  };
  const total = (kind: CardKind) => entries(kind, 'tout').reduce((n, e) => n + e.count, 0);
  // De la carte or jusqu'au GOAT
  const kinds = [...KIND_ORDER].reverse().filter((k) => !HIDDEN.includes(k) && total(k) > 0);

  const goTo = (c: Career) => {
    tap();
    router.push({ pathname: '/joueur/[id]', params: { id: c.profile.id } });
  };

  // ----- Un type de carte : les cartes de toute la communauté -----
  if (open) {
    const info = CARD_KINDS[open];
    const seasonal = !BASE_KINDS.includes(open) && !isPermanent(open);
    const list = entries(open, seasonal ? period : 'tout');
    const n = list.reduce((a, e) => a + e.count, 0);
    return (
      <Screen>
        <Stack.Screen options={{ title: open === 'base' ? 'Carte Or' : info.name }} />
        <T variant="small" style={{ color: C.gold, fontWeight: '800' }} onPress={() => setOpen(null)}>
          ‹ Toutes les cartes
        </T>
        {seasonal && (
          <Chips<Period>
            options={[
              { value: 'saison', label: season ? `Saison ${season.label}` : 'Cette saison' },
              { value: 'passees', label: 'Saisons passées' },
              { value: 'tout', label: 'Tout' },
            ]}
            value={period}
            onChange={setPeriod}
          />
        )}
        <T variant="small" style={{ color: C.muted }}>
          {list.length} joueur{list.length > 1 ? 's' : ''}
          {n > list.length ? ` · ${n} cartes` : ''}
          {open === 'goat' ? ' · une seule personne à la fois, les anciens restent ici' : ''}
        </T>
        {!list.length && <Empty icon="albums-outline" title="Aucune carte ici" text="Change de saison pour voir les autres." />}
        <Row style={{ flexWrap: 'wrap', gap: S.md, alignItems: 'flex-start' }}>
          {list.map((e) => (
            <Pressable key={e.c.profile.id} onPress={() => goTo(e.c)} style={{ width: tileW }}>
              <CareerCard c={e.c} card={e.card} width={tileW} />
              {e.count > 1 && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>×{e.count}</Text>
                </View>
              )}
              {!!e.card?.endedAt && <Text style={styles.sub}>ancien</Text>}
            </Pressable>
          ))}
        </Row>
      </Screen>
    );
  }

  // ----- Tous les types, par famille -----
  return (
    <Screen>
      <DemoBanner />
      <T variant="small" style={{ color: C.muted }}>
        Touche un type de carte pour voir celles de toute la communauté. Les cartes que personne n’a encore débloquées restent secrètes 🤫
      </T>
      {!kinds.length && <Empty icon="albums-outline" title="Aucune carte pour l’instant" />}
      {[...FAMILIES].reverse().map((f) => {
        const mine = kinds.filter((k) => CARD_KINDS[k].family === f.id);
        if (!mine.length) return null;
        return (
          <View key={f.id} style={{ gap: S.sm }}>
            <T variant="label">
              {f.emoji} {f.title}
            </T>
            <Row style={{ flexWrap: 'wrap', gap: S.md, alignItems: 'flex-start' }}>
              {mine.map((k) => {
                const t = total(k);
                const tpl = TEMPLATES[CARD_KINDS[k].template];
                return (
                  <Pressable
                    key={k}
                    onPress={() => {
                      tap();
                      setPeriod('saison');
                      setOpen(k);
                    }}
                    style={{ width: tileW, gap: 4 }}>
                    {/* Le modèle de la carte, vide : c'est une rubrique, pas la carte d'un joueur */}
                    <Image source={tpl.src} style={{ width: tileW, height: (tileW * tpl.size[1]) / tpl.size[0] }} contentFit="contain" />
                    <Text style={styles.tileTitle} numberOfLines={1}>
                      {k === 'base' ? 'Carte Or' : CARD_KINDS[k].name}
                    </Text>
                    <Text style={[styles.sub, { textAlign: 'center' }]}>
                      {t} carte{t > 1 ? 's' : ''}
                    </Text>
                  </Pressable>
                );
              })}
            </Row>
          </View>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  sub: { color: C.muted, fontSize: 12 },
  tileTitle: { color: C.text, fontSize: 14, fontWeight: '800', textAlign: 'center' },
  badge: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: C.gold,
    borderRadius: 99,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderWidth: 2,
    borderColor: C.bg,
  },
  badgeText: { color: C.bg, fontWeight: '900', fontSize: 13 },
});

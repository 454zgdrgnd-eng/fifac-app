import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { CareerCard } from '@/components/fut-card';
import { Card, Chips, DemoBanner, Empty, Loading, MAX_WIDTH, Row, Screen, T } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { backend } from '@/lib/backend';
import { getCareersCached, type Career } from '@/lib/career';
import { CARD_KINDS, currentSeason, FAMILIES, isPermanent, KIND_ORDER, type CardKind, type CardSeason, type EarnedCard } from '@/lib/cards';

const LIFE = 'vie';
type Holder = { c: Career; cards: EarnedCard[] };

/**
 * Album FIFAC : toutes les cartes débloquées, saison par saison, rangées par famille.
 * Une carte que personne n'a encore débloquée reste cachée. On touche une carte pour voir qui l'a (×2, ×3…).
 */
export default function Album() {
  const { data } = useLoad(async () => {
    const [careers, seasons] = await Promise.all([
      getCareersCached(),
      backend.list<CardSeason>('card_seasons').catch(() => [] as CardSeason[]),
    ]);
    return { careers, seasons: [...seasons].sort((a, b) => (a.started_at < b.started_at ? 1 : -1)) };
  });
  const [tab, setTab] = useState<string | null>(null);
  const [open, setOpen] = useState<CardKind | null>(null);
  const { width } = useWindowDimensions();
  if (!data) return <Loading />;

  const season = currentSeason(data.seasons) ?? data.seasons[0] ?? null;
  const current = tab ?? (season ? String(season.id) : LIFE);
  const life = current === LIFE;
  const inTab = (x: EarnedCard) => (life ? isPermanent(x.kind) : String(x.season) === current);

  // Qui a quelle carte, dans l'onglet choisi
  const byKind = new Map<CardKind, Holder[]>();
  data.careers.forEach((c) => {
    const mine = new Map<CardKind, EarnedCard[]>();
    c.allCards.filter(inTab).forEach((x) => mine.set(x.kind, [...(mine.get(x.kind) ?? []), x]));
    mine.forEach((cards, k) => byKind.set(k, [...(byKind.get(k) ?? []), { c, cards }]));
  });
  byKind.forEach((list) =>
    list.sort((a, b) => b.cards.length - a.cards.length || (b.cards[0].rating ?? b.c.rating) - (a.cards[0].rating ?? a.c.rating)),
  );
  const unlocked = KIND_ORDER.filter((k) => byKind.has(k));

  const inner = Math.min(width, MAX_WIDTH) - 2 * S.lg;
  const tileW = Math.floor((inner - S.md) / 2);
  const tabs = [...data.seasons.map((s) => ({ value: String(s.id), label: `Saison ${s.label}` })), { value: LIFE, label: 'À vie' }];

  if (open && byKind.has(open)) {
    const holders = byKind.get(open)!;
    const top = holders[0];
    return (
      <Screen>
        <T variant="small" style={{ color: C.gold, fontWeight: '800' }} onPress={() => setOpen(null)}>
          ‹ Toutes les cartes
        </T>
        <View style={{ alignItems: 'center', gap: S.sm }}>
          <CareerCard c={top.c} card={top.cards[0]} width={Math.min(240, inner)} />
          <T variant="h2" style={{ textAlign: 'center' }}>
            {CARD_KINDS[open].name}
          </T>
          <T variant="small" style={{ color: C.muted }}>
            {holders.length} joueur{holders.length > 1 ? 's' : ''} · {holders.reduce((n, h) => n + h.cards.length, 0)} carte
            {holders.reduce((n, h) => n + h.cards.length, 0) > 1 ? 's' : ''}
          </T>
        </View>
        <Card style={{ gap: 2, paddingVertical: S.sm }}>
          {holders.map((h) => (
            <Pressable
              key={h.c.profile.id}
              style={styles.row}
              onPress={() => h.c.hasAccount && router.push(`/joueur/${h.c.profile.id}`)}
              disabled={!h.c.hasAccount}>
              <Avatar name={h.c.cardName} url={h.c.profile.avatar_url ?? h.c.photo} size={40} />
              <View style={{ flex: 1 }}>
                <Text style={styles.name} numberOfLines={1}>
                  {h.c.cardName}
                </Text>
                <Text style={styles.sub} numberOfLines={1}>
                  {h.cards
                    .map((x) => x.period ?? x.label)
                    .filter((x) => x && x !== CARD_KINDS[open].name)
                    .slice(0, 3)
                    .join(' · ') || `Note ${h.cards[0].rating ?? h.c.rating}`}
                  {h.cards.some((x) => x.endedAt) ? ' · ancien' : ''}
                </Text>
              </View>
              {h.cards.length > 1 && <Text style={styles.count}>×{h.cards.length}</Text>}
            </Pressable>
          ))}
        </Card>
      </Screen>
    );
  }

  return (
    <Screen>
      <DemoBanner />
      <Chips options={tabs} value={current} onChange={setTab} />
      <T variant="small" style={{ color: C.muted }}>
        {life
          ? 'Les cartes qui restent à vie : carrière, héritage et GOAT.'
          : 'Les cartes débloquées cette saison. Celles que personne n’a encore eues restent secrètes 🤫'}
      </T>
      {!unlocked.length && <Empty icon="albums-outline" title="Aucune carte pour l’instant" text="Les premières arrivent bientôt 👀" />}
      {FAMILIES.map((f) => {
        const kinds = unlocked.filter((k) => CARD_KINDS[k].family === f.id);
        if (!kinds.length) return null;
        return (
          <View key={f.id} style={{ gap: S.sm }}>
            <T variant="label">
              {f.emoji} {f.title}
            </T>
            <Row style={{ flexWrap: 'wrap', gap: S.md, alignItems: 'flex-start' }}>
              {kinds.map((k) => {
                const holders = byKind.get(k)!;
                const total = holders.reduce((n, h) => n + h.cards.length, 0);
                return (
                  <Pressable key={k} onPress={() => setOpen(k)} style={{ width: tileW, gap: 4 }}>
                    <CareerCard c={holders[0].c} card={holders[0].cards[0]} width={tileW} />
                    <Text style={styles.tileTitle} numberOfLines={1}>
                      {CARD_KINDS[k].name}
                    </Text>
                    <Text style={[styles.sub, { textAlign: 'center' }]}>
                      {holders.length} joueur{holders.length > 1 ? 's' : ''}
                      {total > holders.length ? ` · ${total} cartes` : ''}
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
  row: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: 8 },
  name: { color: C.text, fontSize: 15, fontWeight: '700' },
  sub: { color: C.muted, fontSize: 12 },
  count: { color: C.gold, fontSize: 18, fontWeight: '900' },
  tileTitle: { color: C.text, fontSize: 14, fontWeight: '800', textAlign: 'center' },
});

import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { C, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { backend } from '@/lib/backend';
import { todayBirthday } from '@/lib/birthday';
import { findCareer, getCareersCached } from '@/lib/career';
import type { Profile } from '@/lib/types';

import { FutCard } from './fut-card';
import { plural } from './career-view';
import { Card } from './ui';

/** Accueil, le jour J : « 🎂 C'est l'anniversaire de Nadir », avec sa carte, son dernier trophée et son palmarès. */
export function BirthdayCard() {
  const { data } = useLoad(async () => {
    const today = todayBirthday();
    const [profiles, careers] = await Promise.all([
      backend.list<Profile>('profiles', { eq: { birthday: today } }).catch(() => [] as Profile[]),
      getCareersCached().catch(() => []),
    ]);
    return profiles.filter((p) => p.birthday === today).map((p) => ({ p, c: findCareer(careers, { name: p.pseudo, profile_id: p.id }) }));
  });
  if (!data?.length) return null;
  return (
    <>
      {data.map(({ p, c }) => {
        const first = (c?.realName ?? c?.cardName ?? p.pseudo).split(' ')[0];
        const titles = c?.titles.filter((x) => !x.past) ?? [];
        const awards = c?.awards.filter((x) => !x.past) ?? [];
        const last = titles.at(-1)?.label ?? awards.at(-1)?.label ?? null;
        const recap = [
          titles.length && plural(titles.length, 'titre'),
          awards.length && plural(awards.length, 'récompense'),
          c?.weekly && `${c.weekly} TOTW`,
        ].filter(Boolean);
        return (
          <Card key={p.id} gold onPress={() => router.push(`/joueur/${p.id}`)} style={styles.card}>
            {c && <FutCard width={110} name={c.cardName} rating={c.rating} position={c.profile.position} photo={c.photo} stats={c.stats} />}
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={styles.kicker}>🎂 C&apos;EST SON ANNIVERSAIRE</Text>
              <Text style={styles.name}>Joyeux anniversaire {first} !</Text>
              {last ? (
                <Text style={styles.line}>🏆 Dernier trophée : {last}</Text>
              ) : (
                <Text style={styles.line}>Cette année, c&apos;est la tienne 😤</Text>
              )}
              {!!recap.length && <Text style={styles.recap}>{recap.join(' · ')}</Text>}
              <Text style={styles.more}>Voir son profil ›</Text>
            </View>
          </Card>
        );
      })}
    </>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', gap: S.md, alignItems: 'center' },
  kicker: { color: C.gold, fontWeight: '900', fontSize: 12, letterSpacing: 1 },
  name: { color: C.text, fontWeight: '900', fontSize: 20 },
  line: { color: C.text, fontSize: 14 },
  recap: { color: C.muted, fontSize: 13 },
  more: { color: C.gold, fontWeight: '800', fontSize: 13 },
});

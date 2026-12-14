import { useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Field, ListGroup, ListRow, Loading, Screen, T } from '@/components/ui';
import { C } from '@/constants/theme';
import { useAdminGuard } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { getCareers, nickOf, syncCardNames, type Career } from '@/lib/career';

/** Espace président : tous les joueurs (avec ou sans compte) et la photo de leur carte. Seul le président la change. */
export default function AdminCartes() {
  const ok = useAdminGuard();
  const { data } = useLoad(async () => {
    const careers = await getCareers();
    // Fige le prénom et le nom des nouveaux inscrits sur leur carte, pour que tout le monde voie la même
    return (await syncCardNames(careers).catch(() => 0)) ? getCareers() : careers;
  });
  const [q, setQ] = useState('');
  if (!ok || !data) return <Loading />;

  const n = q.trim().toLowerCase();
  const hay = (c: Career) => `${c.cardName} ${c.profile.pseudo} ${c.realName ?? ''}`.toLowerCase();
  // Toujours le prénom et le nom ; le pseudo du compte à côté
  const list = data.filter((c) => !n || hay(c).includes(n)).sort((a, b) => a.cardName.localeCompare(b.cardName, 'fr'));
  const withPhoto = data.filter((c) => c.photo).length;

  return (
    <Screen>
      <T variant="small" style={{ color: C.muted }}>
        {withPhoto} carte{withPhoto > 1 ? 's' : ''} avec photo sur {data.length} joueurs. Touche un joueur pour changer la photo de sa
        carte.
      </T>
      <Field label="" value={q} onChangeText={setQ} placeholder="Rechercher un joueur" autoCapitalize="none" />
      <ListGroup>
        {list.map((c) => (
          <ListRow
            key={c.profile.id}
            title={c.cardName}
            value={nickOf(c)}
            onPress={() => router.push({ pathname: '/admin/carte/[key]', params: { key: c.profile.id } })}

            left={
              <View>
                <Avatar name={c.cardName} url={c.photo} size={40} gold={!!c.photo} />
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{c.rating}</Text>
                </View>
              </View>
            }
          />
        ))}
      </ListGroup>
      <T variant="small" style={{ color: C.faint }}>
        Pour voir une carte ou retirer sa photo, ouvre la fiche du joueur (Classements, Hall of Fame).
      </T>
    </Screen>
  );
}

const styles = StyleSheet.create({
  badge: {
    position: 'absolute',
    right: -6,
    bottom: -4,
    backgroundColor: C.gold,
    borderRadius: 8,
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: C.bg,
  },
  badgeText: { color: C.bg, fontSize: 10, fontWeight: '900' },
});

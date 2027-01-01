import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Button, Field, ListGroup, ListRow, Loading, Row, Screen, T } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { confirm, toast, useAdminGuard } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { archivePlayers, getArchived, unarchivePlayers } from '@/lib/archive';
import { getCareers, nickOf, syncCardNames, type Career } from '@/lib/career';

/** Espace président : tous les joueurs (avec ou sans compte) et la photo de leur carte. Seul le président la change. */
export default function AdminCartes() {
  const ok = useAdminGuard();
  const { data } = useLoad(async () => {
    // Tout le monde, supporters et arbitres compris (avec leur statut à droite)
    const careers = await getCareers();
    // Fige le prénom et le nom des nouveaux inscrits sur leur carte, pour que tout le monde voie la même
    return (await syncCardNames(careers).catch(() => 0)) ? getCareers() : careers;
  });
  const archived = useLoad(() => getArchived(true));
  const [q, setQ] = useState('');
  const [picking, setPicking] = useState(false); // « Archiver plusieurs joueurs »
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [showArchived, setShowArchived] = useState(false);
  if (!ok || !data || !archived.data) return <Loading />;

  const n = q.trim().toLowerCase();
  const hay = (c: Career) => `${c.cardName} ${c.profile.pseudo} ${c.realName ?? ''}`.toLowerCase();
  const sorted = data.filter((c) => !n || hay(c).includes(n)).sort((a, b) => a.cardName.localeCompare(b.cardName, 'fr'));
  // Les joueurs archivés restent dans l'historique, mais plus dans cette liste
  const list = sorted.filter((c) => !archived.data!.has(c.profile.id));
  const old = sorted.filter((c) => archived.data!.has(c.profile.id));

  const toggle = (id: string) =>
    setPicked((s) => {
      const x = new Set(s);
      if (x.has(id)) x.delete(id);
      else x.add(id);
      return x;
    });
  const archiveSelected = () =>
    confirm(
      `Archiver ${picked.size} joueur${picked.size > 1 ? 's' : ''} ?`,
      'Ils disparaissent de cette liste et des suggestions, mais restent dans les palmarès, le Hall of Fame et les classements.',
      async () => {
        await archivePlayers([...picked]);
        setPicked(new Set());
        setPicking(false);
        archived.reload();
        toast('Joueurs archivés 🗄️');
      },
    );

  const avatar = (c: Career) => (
    <View>
      <Avatar name={c.cardName} url={c.profile.avatar_url ?? c.photo} size={40} gold={!!c.photo} />
      <View style={styles.badge}>
        <Text style={styles.badgeText}>{c.rating}</Text>
      </View>
    </View>
  );

  return (
    <Screen>
      <T variant="small" style={{ color: C.muted }}>
        Touche un joueur pour tout gérer au même endroit : sa carte (photo, note, stats), ses cartes spéciales et son compte.
      </T>
      <Field label="" toTop value={q} onChangeText={setQ} placeholder="Rechercher un joueur" autoCapitalize="none" />
      <Button
        title={picking ? 'Annuler' : 'Archiver plusieurs joueurs'}
        icon={picking ? 'close' : 'archive-outline'}
        variant="ghost"
        onPress={() => {
          setPicking(!picking);
          setPicked(new Set());
        }}
      />
      {picking && (
        <T variant="small" style={{ color: C.muted }}>
          Coche les anciens joueurs à ranger : ils gardent leur palmarès.
        </T>
      )}
      <ListGroup>
        {list.map((c) => (
          <ListRow
            key={c.profile.id}
            title={c.cardName}
            value={picking ? null : c.supporter ? 'Supporter 💛' : c.referee ? 'Arbitre 🟨' : nickOf(c)}
            onPress={() =>
              picking ? toggle(c.profile.id) : router.push({ pathname: '/admin/carte/[key]', params: { key: c.profile.id } })
            }
            left={
              picking ? (
                <Row style={{ gap: S.sm }}>
                  <Ionicons
                    name={picked.has(c.profile.id) ? 'checkbox' : 'square-outline'}
                    size={22}
                    color={picked.has(c.profile.id) ? C.gold : C.muted}
                  />
                  {avatar(c)}
                </Row>
              ) : (
                avatar(c)
              )
            }
          />
        ))}
      </ListGroup>
      {picking && picked.size > 0 && (
        <Button title={`Archiver ${picked.size} joueur${picked.size > 1 ? 's' : ''}`} icon="archive" onPress={archiveSelected} />
      )}

      {/* Archivés : repliés en bas, au cas où */}
      {old.length > 0 && (
        <>
          <Pressable onPress={() => setShowArchived(!showArchived)} style={{ paddingVertical: S.sm }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T variant="label" style={{ color: C.muted }}>
                🗄️ Archivés ({old.length})
              </T>
              <Ionicons name={showArchived ? 'chevron-up' : 'chevron-down'} size={18} color={C.muted} />
            </Row>
          </Pressable>
          {showArchived && (
            <ListGroup>
              {old.map((c) => (
                <ListRow
                  key={c.profile.id}
                  title={c.cardName}
                  value="Désarchiver"
                  onPress={() =>
                    unarchivePlayers([c.profile.id])
                      .then(() => archived.reload())
                      .catch(() => {})
                  }
                  left={avatar(c)}
                />
              ))}
            </ListGroup>
          )}
        </>
      )}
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

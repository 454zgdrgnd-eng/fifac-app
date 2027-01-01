import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { CardValuesEditor, fromValues, toValues } from '@/components/card-values';
import { CareerCard } from '@/components/fut-card';
import { PalmaresBox } from '@/components/palmares-link';
import { Button, Card, Chips, Field, Loading, Row, Screen, Segmented, T } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { confirm, toast, useAdminGuard } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { backend } from '@/lib/backend';
import { getCareers, nickOf, type Career } from '@/lib/career';
import type { AdminRow, Legacy, Position } from '@/lib/types';
import { CARD_KINDS, isPermanent, type EarnedCard } from '@/lib/cards';
import { removeEarned, revealEarned, saveEarnedValues, setCardPosition, setEarnedPhoto } from '@/lib/card-admin';
import { removeCardPhoto, setCardName, setCardPhoto, setCardStats } from '@/lib/player-photo';
import { loadAdminIds } from '@/lib/president';
import { archivePlayers, getArchived, unarchivePlayers } from '@/lib/archive';
import { getPhones, isValidPhone, openWhatsApp, savePhone } from '@/lib/phone';

const POSITIONS: Position[] = ['Gardien', 'Défenseur', 'Milieu', 'Attaquant'];

/** Espace président : régler la carte ordinaire d'un joueur (photo, note, stats) et voir ses cartes spéciales. */
export default function AdminCarte() {
  const ok = useAdminGuard();
  const { key } = useLocalSearchParams<{ key: string }>();
  const { data, reload } = useLoad(async () => {
    const [careers, admins, legacy, me, phones] = await Promise.all([
      getCareers(),
      backend.list<AdminRow>('admins').catch(() => [] as AdminRow[]),
      backend.list<Legacy>('profile_legacy').catch(() => [] as Legacy[]),
      backend.userId(),
      getPhones(),
    ]);
    return { careers, admins: admins.map((a) => a.id), legacy, me, phones };
  });
  const c = data?.careers.find((x) => x.profile.id === key);
  if (!ok || !data || !c) return <Loading />;
  return (
    <Editor
      key={c.profile.id}
      c={c}
      careers={data.careers}
      reload={reload}
      isAdmin={data.admins.includes(c.profile.id)}
      isMe={c.profile.id === data.me}
      past={data.legacy.find((l) => l.id === c.profile.id) ?? null}
      phone={data.phones.find((p) => p.id === c.profile.id)?.phone ?? ''}
    />
  );
}

/** Tout ce qui concerne un joueur au même endroit : sa carte, ses cartes spéciales, son compte. */
function Editor({
  c,
  careers,
  reload,
  isAdmin,
  isMe,
  past,
  phone: savedPhone,
}: {
  c: Career;
  careers: Career[];
  reload: () => void;
  isAdmin: boolean;
  isMe: boolean;
  past: Legacy | null;
  phone: string;
}) {
  const [phone, setPhone] = useState(savedPhone);
  const [titles, setTitles] = useState(String(past?.titles ?? 0));
  const [awards, setAwards] = useState(String(past?.awards ?? 0));
  const [cardName, setCardNameText] = useState(c.cardName);
  const [position, setPosition] = useState<Position | null>((c.position as Position | null) ?? null);
  const [values, setValues] = useState(() => toValues(c.rating, c.stats));
  const v = fromValues(values);

  const save = async () => {
    try {
      await setCardStats(c.profile.id, v.rating, v.stats);
      await setCardName(c.profile.id, cardName);
      if (position !== c.position) await setCardPosition(c.profile.id, position);
      toast('Carte enregistrée', `${cardName.trim() || c.cardName} : ${v.rating ?? c.rating}`);
      reload();
    } catch (e) {
      toast('Erreur', e instanceof Error ? e.message : String(e));
    }
  };
  const preview = { ...c, cardName: cardName.trim() || c.cardName, rating: v.rating ?? c.rating, stats: v.stats, position };
  // Fiche en 3 onglets : la carte, le palmarès, le compte (au lieu d'une seule page très longue)
  const [tab, setTab] = useState<'carte' | 'palmares' | 'compte'>(c.hasAccount && !c.profile.player_key ? 'palmares' : 'carte');

  return (
    <Screen>
      <Stack.Screen options={{ title: c.cardName }} />
      <View style={{ alignItems: 'center' }}>
        <CareerCard
          c={preview}
          onPhoto={async () => {
            try {
              if (await setCardPhoto(c.profile.id)) reload();
            } catch (e) {
              toast('Photo', e instanceof Error ? e.message : String(e));
            }
          }}
        />
      </View>
      {c.baseKind !== 'base' && (
        <T variant="small" style={{ color: C.gold, textAlign: 'center' }}>
          Carte {CARD_KINDS[c.baseKind].name} à la place de sa carte or, tant qu&apos;il a ce rôle.
        </T>
      )}
      <Segmented<'carte' | 'palmares' | 'compte'>
        value={tab}
        onChange={setTab}
        options={[
          { value: 'carte', label: 'Carte' },
          { value: 'palmares', label: 'Palmarès' },
          ...(c.hasAccount ? [{ value: 'compte' as const, label: 'Compte' }] : []),
        ]}
      />
      {tab === 'palmares' && (
        <>
          <PalmaresBox c={c} careers={careers} reload={reload} />
          {c.hasAccount && (
            <Card style={{ gap: S.md }}>
              <T variant="label">Palmarès d&apos;avant l&apos;appli (à la main)</T>
              <T variant="small" style={{ color: C.muted }}>
                Seulement si un titre ou une récompense n&apos;apparaît pas dans l&apos;historique relié au-dessus.
              </T>
              <Row>
                <View style={{ flex: 1 }}>
                  <Field label="Titres avant l'appli" value={titles} onChangeText={setTitles} keyboardType="number-pad" />
                </View>
                <View style={{ flex: 1 }}>
                  <Field label="Récompenses avant" value={awards} onChangeText={setAwards} keyboardType="number-pad" />
                </View>
              </Row>
              <Button
                title="Enregistrer le palmarès d'avant"
                variant="ghost"
                onPress={async () => {
                  try {
                    await backend.upsert('profile_legacy', {
                      id: c.profile.id,
                      titles: Math.max(0, parseInt(titles, 10) || 0),
                      awards: Math.max(0, parseInt(awards, 10) || 0),
                    });
                    toast('Palmarès enregistré');
                    reload();
                  } catch (e) {
                    toast('Erreur', String(e));
                  }
                }}
              />
            </Card>
          )}
        </>
      )}
      {tab === 'carte' && (
        <>
          <Card style={{ gap: S.md }}>
            <T variant="label">Sa carte</T>
            <Field
              label="Prénom et nom (nom officiel)"
              value={cardName}
              onChangeText={setCardNameText}
              placeholder={c.cardName}
              autoCapitalize="words"
            />
            <T variant="small" style={{ color: C.faint, marginTop: -S.sm }}>
              Corrigé ici, il change partout : carte, stats, feuilles de match, équipe de la semaine, joueurs du mois, palmarès.
            </T>
            <T variant="small" style={{ color: C.muted }}>
              Poste
            </T>
            <Chips<Position> options={POSITIONS.map((p) => ({ value: p, label: p }))} value={position} onChange={setPosition} />
            <CardValuesEditor value={values} onChange={setValues} position={position} kind={c.baseKind} />
            <T variant="small" style={{ color: C.muted }}>
              Stats : toutes ou aucune. Elles servent de base aux cartes spéciales.
            </T>
            <Button title="Enregistrer la carte" icon="checkmark" onPress={save} />
            {!!c.photo && (
              <Button
                title="Recadrer la photo"
                icon="crop-outline"
                variant="ghost"
                onPress={() => router.push({ pathname: '/admin/recadrer/[key]', params: { key: c.profile.id } })}
              />
            )}
            {!!c.photo && (
              <Button
                title="Retirer la photo"
                icon="trash-outline"
                variant="danger"
                onPress={() =>
                  confirm('Retirer la photo ?', 'La carte reprend la silhouette.', async () => {
                    await removeCardPhoto(c.profile.id);
                    reload();
                  })
                }
              />
            )}
          </Card>

          <Card style={{ gap: S.sm }}>
            <T variant="label">Ses cartes · {c.allCards.length}</T>
            <T variant="small" style={{ color: C.muted }}>
              Pour lui en donner une nouvelle : Espace président › Cartes FIFAC. Touche « Modifier » pour changer la note et les stats
              d&apos;une version.
            </T>
            {!c.allCards.length && !c.pendingCards.length && (
              <T variant="small" style={{ color: C.muted }}>
                Aucune pour l&apos;instant.
              </T>
            )}
            {[...c.pendingCards, ...c.allCards].map((x) => (
              <EarnedRow key={x.uid} c={c} card={x} reload={reload} />
            ))}
          </Card>
        </>
      )}

      {tab === 'compte' && c.hasAccount && (
        <Card style={{ gap: S.md }}>
          <T variant="label">Son compte</T>
          {!!nickOf(c) && (
            <T variant="small" style={{ color: C.muted }}>
              Pseudo : {nickOf(c)}
            </T>
          )}
          {/* Téléphone : privé (lui et le Président), le Président peut le corriger */}
          <Field label="Téléphone (privé)" value={phone} onChangeText={setPhone} placeholder="06 12 34 56 78" keyboardType="phone-pad" />
          <Row style={{ gap: S.sm }}>
            <View style={{ flex: 1 }}>
              <Button
                title="Enregistrer le numéro"
                variant="ghost"
                disabled={!isValidPhone(phone) || phone.trim() === savedPhone}
                onPress={async () => {
                  try {
                    await savePhone(c.profile.id, phone);
                    toast('Numéro enregistré ✅');
                    reload();
                  } catch (e) {
                    toast('Erreur', e instanceof Error ? e.message : String(e));
                  }
                }}
              />
            </View>
            {isValidPhone(savedPhone) && (
              <Button
                title="WhatsApp"
                icon="logo-whatsapp"
                variant="ghost"
                onPress={() => openWhatsApp(savedPhone, '').catch(() => toast('WhatsApp', "Impossible d'ouvrir WhatsApp."))}
              />
            )}
          </Row>
          {!isMe && (
            <View style={{ gap: 6 }}>
              <T variant="label">Statut</T>
              <Segmented<'joueur' | 'supporter' | 'arbitre'>
                options={[
                  { value: 'joueur', label: 'Joueur' },
                  { value: 'supporter', label: 'Supporter' },
                  { value: 'arbitre', label: 'Arbitre' },
                ]}
                value={c.referee ? 'arbitre' : c.supporter ? 'supporter' : 'joueur'}
                onChange={(role) => {
                  const now = c.referee ? 'arbitre' : c.supporter ? 'supporter' : 'joueur';
                  if (role === now) return;
                  const what =
                    role === 'joueur'
                      ? 'Sa carte or revient, et il réapparaît dans la Collection, le Ballon d’Or et les choix d’équipe.'
                      : role === 'supporter'
                        ? 'Il garde l’accès à toute l’appli (fil, Journal, matchs, Jeux), mais il n’a plus de carte et n’apparaît plus dans la Collection, le Ballon d’Or ni les choix d’équipe. Son palmarès est gardé.'
                        : 'Sa carte devient une carte Arbitre (au lieu de la carte or), et il n’apparaît plus dans la Collection, le Ballon d’Or ni les choix d’équipe. Il garde toute l’appli et son palmarès.';
                  confirm(
                    `${c.cardName} : ${role === 'joueur' ? 'Joueur' : role === 'supporter' ? 'Supporter' : 'Arbitre'} ?`,
                    what,
                    async () => {
                      try {
                        if (role === 'joueur') await backend.remove('supporters', c.profile.id);
                        else await backend.upsert('supporters', { id: c.profile.id, role });
                        reload();
                      } catch (e) {
                        toast('Erreur', String(e));
                      }
                    },
                  );
                }}
              />
            </View>
          )}
          {!isMe && (
            <Button
              title={isAdmin ? 'Retirer les droits admin 🪖' : 'Faire admin 🪖'}
              icon="shield-outline"
              variant={isAdmin ? 'danger' : 'ghost'}
              onPress={() =>
                confirm(
                  isAdmin ? 'Retirer les droits admin ?' : 'Faire admin 🪖 ?',
                  isAdmin
                    ? 'Il ne pourra plus modérer le fil, publier les Temps forts ni noter le five.'
                    : 'Il pourra modérer le fil (commentaires, photos, signalements), publier les Temps forts et noter les joueurs du five. Tout le reste reste au Président.',
                  async () => {
                    try {
                      if (isAdmin) await backend.remove('admins', c.profile.id);
                      else await backend.insert('admins', { id: c.profile.id });
                      reload();
                      loadAdminIds(true).catch(() => {});
                    } catch (e) {
                      toast('Erreur', String(e));
                    }
                  },
                )
              }
            />
          )}
        </Card>
      )}
      {(tab === 'compte' || !c.hasAccount) && !isMe && <ArchiveButton id={c.profile.id} name={c.cardName} />}
      {/* Compte avec de fausses infos (faux numéro, n'importe quoi…) : suppression définitive */}
      {tab === 'compte' && !isMe && !isAdmin && !c.profile.id.startsWith('n:') && (
        <Button
          title="Supprimer définitivement son compte"
          icon="trash-outline"
          variant="danger"
          onPress={() =>
            confirm(
              `Supprimer le compte de ${c.cardName} ?`,
              "C'est définitif : son profil, ses photos, commentaires, likes, pronos et inscriptions sont effacés. Son palmarès (matchs, buts, titres) reste. S'il revient sur l'appli, il devra recréer un compte avec un code d'invitation.",
              async () => {
                try {
                  await backend.rpc('admin_delete_account', { target: c.profile.id });
                  toast('Compte supprimé', `${c.cardName} n'a plus de compte sur l'appli.`);
                  router.back();
                } catch (e) {
                  toast('Suppression impossible', e instanceof Error ? e.message : String(e));
                }
              },
            )
          }
        />
      )}
    </Screen>
  );
}

/** Une carte du joueur : note, état, photo, révéler, modifier, retirer. */
function EarnedRow({ c, card, reload }: { c: Career; card: EarnedCard; reload: () => void }) {
  const [editing, setEditing] = useState(false);
  const [values, setValues] = useState(() => toValues(card.rating ?? c.rating, card.stats ?? c.stats));
  const info = CARD_KINDS[card.kind];
  const state =
    card.status === 'pending'
      ? 'à révéler'
      : card.endedAt
        ? 'ancienne'
        : !isPermanent(card.kind) && !c.cards.some((x) => x.uid === card.uid)
          ? 'saison passée'
          : null;
  const act = async (fn: () => Promise<unknown>, done?: string) => {
    try {
      await fn();
      if (done) toast(done);
      reload();
    } catch (e) {
      toast('Erreur', e instanceof Error ? e.message : String(e));
    }
  };
  return (
    <View style={{ gap: S.sm, paddingVertical: 4 }}>
      <Row style={{ justifyContent: 'space-between', gap: S.sm }}>
        <View style={{ flex: 1 }}>
          <T style={{ fontWeight: '700' }}>
            {info.name} · {card.rating ?? c.rating}
            {state ? ` · ${state}` : ''}
          </T>
          <T variant="small" style={{ color: C.muted }}>
            {card.label}
            {card.photo && /\.png($|\?)/i.test(card.photo) ? ' · photo propre' : ''}
          </T>
        </View>
        <Text style={{ color: C.gold, fontSize: 13 }} onPress={() => setEditing(!editing)}>
          {editing ? 'Fermer' : 'Modifier'}
        </Text>
        {card.status === 'pending' && (
          <Text
            style={{ color: C.gold, fontSize: 13, fontWeight: '800' }}
            onPress={() => act(() => revealEarned(card), 'Carte révélée 🃏')}>
            Révéler
          </Text>
        )}
      </Row>
      {editing && (
        <View style={{ gap: S.sm }}>
          <CardValuesEditor value={values} onChange={setValues} position={c.position} kind={card.kind} />
          <Row style={{ gap: S.sm }}>
            <View style={{ flex: 1 }}>
              <Button
                title="Enregistrer"
                icon="checkmark"
                onPress={() => {
                  const v = fromValues(values);
                  act(() => saveEarnedValues(card, v.rating, v.stats), 'Enregistré ✅');
                }}
              />
            </View>
            <Button title="Photo" icon="camera-outline" variant="ghost" onPress={() => act(() => setEarnedPhoto(card))} />
          </Row>
          <Button
            title="Retirer cette carte"
            icon="trash-outline"
            variant="danger"
            onPress={() =>
              confirm('Retirer cette carte ?', `${info.name} · ${card.label} : elle disparaît du profil de ${c.cardName}.`, () =>
                act(() => removeEarned(card), 'Carte retirée'),
              )
            }
          />
        </View>
      )}
    </View>
  );
}

/** Archiver : le joueur sort de la liste et des suggestions, mais garde tout son palmarès. */
function ArchiveButton({ id, name }: { id: string; name: string }) {
  const archived = useLoad(() => getArchived(true), [id]);
  if (!archived.data) return null;
  const on = archived.data.has(id);
  return (
    <Button
      title={on ? 'Désarchiver ce joueur' : 'Archiver ce joueur'}
      icon={on ? 'arrow-undo-outline' : 'archive-outline'}
      variant="ghost"
      onPress={() =>
        on
          ? unarchivePlayers([id]).then(() => archived.reload())
          : confirm(
              `Archiver ${name} ?`,
              "Il disparaît de la liste des joueurs et des suggestions, mais reste dans les palmarès, le Hall of Fame et les classements. S'il rejoue, il revient tout seul.",
              () => archivePlayers([id]).then(() => archived.reload()),
            )
      }
    />
  );
}

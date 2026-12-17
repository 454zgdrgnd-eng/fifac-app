import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { FutCard, KEEPER_STAT_LABELS, STAT_LABELS } from '@/components/fut-card';
import { Button, Card, Chips, Field, Loading, Row, Screen, T } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { confirm, toast, useAdminGuard } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { backend } from '@/lib/backend';
import { getCareers, nickOf, type Career } from '@/lib/career';
import type { AdminRow, CardType, Legacy } from '@/lib/types';
import { CARD_KINDS, cardRating, kindOfType } from '@/lib/cards';
import { removeCardPhoto, setCardName, setCardPhoto, setCardStats } from '@/lib/player-photo';
import { loadAdminIds } from '@/lib/president';
import { archivePlayers, getArchived, unarchivePlayers } from '@/lib/archive';
import { getPhones, isValidPhone, openWhatsApp, savePhone } from '@/lib/phone';

const clamp = (v: string) => {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? Math.max(1, Math.min(99, n)) : null;
};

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
  reload,
  isAdmin,
  isMe,
  past,
  phone: savedPhone,
}: {
  c: Career;
  reload: () => void;
  isAdmin: boolean;
  isMe: boolean;
  past: Legacy | null;
  phone: string;
}) {
  const [phone, setPhone] = useState(savedPhone);
  const { data: types } = useLoad(() => backend.list<CardType>('card_types', { order: { column: 'sort' } }).catch(() => [] as CardType[]));
  const [giveOpen, setGiveOpen] = useState(false);
  const [giveType, setGiveType] = useState<string | null>(null);
  const [givePeriod, setGivePeriod] = useState('');
  const [titles, setTitles] = useState(String(past?.titles ?? 0));
  const [awards, setAwards] = useState(String(past?.awards ?? 0));
  const [rating, setRating] = useState(String(c.rating));
  const [cardName, setCardNameText] = useState(c.cardName);
  const [stats, setStats] = useState<string[]>((c.stats ?? [0, 0, 0, 0, 0, 0]).map((n) => (n ? String(n) : '')));

  const labels = c.profile.position === 'Gardien' ? KEEPER_STAT_LABELS : STAT_LABELS;
  const nums = stats.map(clamp);
  const fullStats = nums.every((n) => n !== null) ? (nums as number[]) : null;
  const previewRating = clamp(rating) ?? c.rating;

  const save = async () => {
    try {
      await setCardStats(c.profile.id, clamp(rating), fullStats);
      await setCardName(c.profile.id, cardName);
      toast('Carte enregistrée', `${cardName.trim() || c.cardName} : ${previewRating}`);
      reload();
    } catch (e) {
      toast('Erreur', e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: c.cardName }} />
      <FutCard
        name={cardName.trim() || c.cardName}
        rating={previewRating}
        position={c.profile.position}
        photo={c.photo}
        stats={fullStats}
        onPhoto={async () => {
          try {
            if (await setCardPhoto(c.profile.id)) reload();
          } catch (e) {
            toast('Photo', e instanceof Error ? e.message : String(e));
          }
        }}
      />
      <Card style={{ gap: S.md }}>
        <T variant="label">Carte ordinaire</T>
        <Field
          label="Prénom et nom sur la carte"
          value={cardName}
          onChangeText={setCardNameText}
          placeholder={c.cardName}
          autoCapitalize="words"
        />
        <Field label="Note (1 à 99)" value={rating} onChangeText={setRating} keyboardType="number-pad" maxLength={2} />
        <T variant="small" style={{ color: C.muted }}>
          Stats (toutes ou aucune)
        </T>
        <Row style={{ flexWrap: 'wrap', gap: S.sm }}>
          {labels.map((l, i) => (
            <View key={l} style={{ width: '30%' }}>
              <Field
                label={l}
                value={stats[i]}
                onChangeText={(v) => setStats((s) => s.map((x, j) => (j === i ? v : x)))}
                keyboardType="number-pad"
                maxLength={2}
              />
            </View>
          ))}
        </Row>
        <Button title="Enregistrer la carte" icon="checkmark" onPress={save} />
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
        <T variant="label">Ses cartes spéciales · {c.cards.length}</T>
        <T variant="small" style={{ color: C.muted }}>
          Données automatiquement (équipe de la semaine, joueur du mois, titres, récompenses, sélection, saison). Leur note suit celle de sa
          carte.
        </T>
        {!c.cards.length && (
          <T variant="small" style={{ color: C.muted }}>
            Aucune pour l&apos;instant.
          </T>
        )}
        {c.cards.map((x) => (
          <Row key={x.id} style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <T style={{ fontWeight: '700' }}>
                {x.custom?.name ?? CARD_KINDS[x.kind].name} · {cardRating(c.rating, x.kind)}
              </T>
              <T variant="small" style={{ color: C.muted }}>
                {x.period}
              </T>
            </View>
            {x.id.startsWith('sp-') && (
              <Text
                style={{ color: C.live, fontSize: 13 }}
                onPress={() =>
                  confirm('Retirer cette carte ?', `${x.custom?.name ?? CARD_KINDS[x.kind].name} · ${x.period}`, async () => {
                    await backend.remove('special_cards', x.id.slice(3));
                    reload();
                  })
                }>
                Retirer
              </Text>
            )}
          </Row>
        ))}
      </Card>

      {/* Cas exceptionnel : une carte donnée à la main (la note suit toujours celle de sa carte) */}
      {!giveOpen ? (
        <Button title="Donner une carte exceptionnelle" icon="sparkles-outline" variant="ghost" onPress={() => setGiveOpen(true)} />
      ) : (
        <Card style={{ gap: S.md }}>
          <T variant="label">Carte exceptionnelle</T>
          <Chips value={giveType} onChange={setGiveType} options={(types ?? []).map((t) => ({ value: t.id, label: t.name }))} />
          <Field label="Période" value={givePeriod} onChangeText={setGivePeriod} placeholder="Décembre 2026, Copa Karim 2027…" />
          <Button
            title="Donner la carte"
            icon="sparkles-outline"
            disabled={!giveType || !givePeriod.trim()}
            onPress={async () => {
              try {
                const kind = kindOfType(giveType!);
                await backend.insert('special_cards', {
                  type_id: giveType,
                  player_key: c.profile.id,
                  player_name: c.cardName,
                  period: givePeriod.trim(),
                  rating: cardRating(c.rating, kind),
                  photo_url: null,
                  created_at: new Date().toISOString(),
                });
                toast('Carte donnée', `${types?.find((t) => t.id === giveType)?.name} · ${givePeriod.trim()}`);
                setGivePeriod('');
                setGiveOpen(false);
                reload();
              } catch (e) {
                toast('Erreur', e instanceof Error ? e.message : String(e));
              }
            }}
          />
        </Card>
      )}

      {c.hasAccount && (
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
      {!isMe && <ArchiveButton id={c.profile.id} name={c.cardName} />}
    </Screen>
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

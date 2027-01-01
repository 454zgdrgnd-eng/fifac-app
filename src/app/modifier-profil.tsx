import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Button, Card, Field, Loading, Screen, Segmented, SectionTitle, T } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { confirm, toast } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { getMe, type Me } from '@/lib/api';
import { backend } from '@/lib/backend';
import { cleanBirthday, showBirthday } from '@/lib/birthday';
import { isValidPhone, savePhone } from '@/lib/phone';
import { pickPlayerCardData } from '@/lib/player-photo';
import { checkPseudo } from '@/lib/pseudo';
import { sessionChanged } from '@/lib/session';
import { POSITIONS, type Position } from '@/lib/types';

/** Modifier mon profil : une page à part, rangée par sujet, avec « Enregistrer » toujours visible en bas. */
export default function ModifierProfil() {
  const me = useLoad(getMe);
  if (!me.data?.userId || !me.data.profile) return <Loading />;
  return <Editor me={me.data} />;
}

function Editor({ me }: { me: Me }) {
  const [pseudo, setPseudo] = useState(me.profile?.pseudo ?? '');
  const [phone, setPhone] = useState(me.phone ?? '');
  const [bday, setBday] = useState(showBirthday(me.profile?.birthday));
  const [position, setPosition] = useState<Position | null>(me.profile?.position ?? null);
  const [avatar, setAvatar] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const changed =
    pseudo.trim() !== (me.profile?.pseudo ?? '') ||
    phone.trim() !== (me.phone ?? '') ||
    bday.trim() !== showBirthday(me.profile?.birthday) ||
    position !== (me.profile?.position ?? null);
  const phoneOk = isValidPhone(phone);
  const bdayOk = !bday.trim() || !!cleanBirthday(bday);

  const changePhoto = async () => {
    try {
      const url = await pickPlayerCardData('avatar');
      if (!url) return;
      await backend.update('profiles', me.userId!, { avatar_url: url });
      setAvatar(url);
      toast('Photo changée ✅');
    } catch (e) {
      toast('Photo', e instanceof Error ? e.message : String(e));
    }
  };

  const save = async () => {
    setBusy(true);
    try {
      const p = await checkPseudo(pseudo, me.userId!);
      await backend.update('profiles', me.userId!, { pseudo: p, position, birthday: cleanBirthday(bday) });
      if (phone.trim() !== (me.phone ?? '')) await savePhone(me.userId!, phone);
      toast('Profil enregistré ✅');
      router.back();
    } catch (e) {
      toast(
        'Pseudo',
        e instanceof Error ? (e.message.includes('Déjà') ? 'Ce pseudo est déjà pris, choisis-en un autre.' : e.message) : String(e),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen
      footer={
        <Button
          title={changed ? 'Enregistrer' : 'Rien à enregistrer'}
          icon="checkmark-circle"
          loading={busy}
          onPress={save}
          disabled={!changed || pseudo.trim().length < 2 || !phoneOk || !bdayOk}
        />
      }>
      {/* Photo */}
      <View style={{ alignItems: 'center', gap: S.sm }}>
        <Pressable onPress={changePhoto} accessibilityRole="button" accessibilityLabel="Changer ma photo de profil">
          <Avatar name={me.profile?.pseudo ?? '?'} url={avatar ?? me.profile?.avatar_url} size={96} gold />
          <View style={styles.camera}>
            <Ionicons name="camera" size={16} color={C.bg} />
          </View>
        </Pressable>
        <Pressable onPress={changePhoto} hitSlop={8}>
          <Text style={styles.link}>Changer la photo</Text>
        </Pressable>
        <T variant="small" style={{ color: C.faint, textAlign: 'center' }}>
          C&apos;est ta photo de profil. La photo de ta carte FIFAC est choisie par le Président.
        </T>
      </View>

      {/* Identité */}
      <SectionTitle>Moi</SectionTitle>
      <Card style={{ gap: S.md }}>
        {me.identity && (
          <View style={{ gap: 2 }}>
            <T variant="small" style={{ color: C.muted }}>
              Nom officiel
            </T>
            <T style={{ fontWeight: '800' }}>
              {me.identity.first_name} {me.identity.last_name}
            </T>
            <T variant="small" style={{ color: C.faint }}>
              Une faute ? Demande au Président de le corriger.
            </T>
          </View>
        )}
        <Field label="Pseudo (visible par tous)" value={pseudo} onChangeText={setPseudo} maxLength={20} />
        <Field
          label="Anniversaire (jour/mois)"
          value={bday}
          onChangeText={setBday}
          placeholder="07/03"
          keyboardType="numbers-and-punctuation"
          maxLength={5}
        />
        {!bdayOk && (
          <T variant="small" style={{ color: C.live }}>
            Écris le jour et le mois, par exemple 07/03.
          </T>
        )}
      </Card>

      {/* Poste */}
      <SectionTitle>Mon poste préféré</SectionTitle>
      <Segmented<Position>
        value={position ?? ('' as Position)}
        onChange={setPosition}
        options={POSITIONS.map((p) => ({ value: p, label: p }))}
      />

      {/* Contact privé */}
      <SectionTitle>Contact privé</SectionTitle>
      <Card style={{ gap: S.sm }}>
        <Field
          label="Téléphone"
          value={phone}
          onChangeText={setPhone}
          placeholder="06 12 34 56 78"
          keyboardType="phone-pad"
          autoComplete="tel"
        />
        <Row2>
          <Ionicons name="lock-closed" size={13} color={C.faint} />
          <T variant="small" style={{ color: C.faint, flex: 1 }}>
            Visible seulement par toi et le Président, pour l&apos;organisation.
          </T>
        </Row2>
        {!phoneOk && !!phone.trim() && (
          <T variant="small" style={{ color: C.live }}>
            Ce numéro ne semble pas valide.
          </T>
        )}
      </Card>

      {/* Zone sensible, bien à part */}
      <View style={styles.danger}>
        <T variant="small" style={{ color: C.muted, textAlign: 'center' }}>
          Supprimer ton compte efface ton profil, tes photos et tes commentaires. Les résultats des matchs restent.
        </T>
        <Button
          title="Supprimer mon compte"
          variant="danger"
          icon="trash-outline"
          onPress={() =>
            confirm('Supprimer ton compte ?', 'Ton profil et ton nom seront effacés. Les résultats des matchs restent.', async () => {
              await backend.deleteAccount();
              sessionChanged();
              router.back();
            })
          }
        />
      </View>
    </Screen>
  );
}

function Row2({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>{children}</View>;
}

const styles = StyleSheet.create({
  camera: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: C.gold,
    borderWidth: 3,
    borderColor: C.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  link: { color: C.gold, fontWeight: '800', fontSize: 15 },
  danger: { marginTop: S.xl, gap: S.sm, paddingTop: S.lg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.border },
});

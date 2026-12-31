import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';

import { CareerView } from '@/components/career-view';
import { SupporterView } from '@/components/supporter-view';
import { MySeason } from '@/components/my-season';
import { Button, Card, Chips, DemoBanner, ErrorBox, Field, Loading, Row, Screen, T } from '@/components/ui';
import { CONTACT_EMAIL, DEMO_MODE, REVIEW_EMAIL } from '@/config';
import { C, S } from '@/constants/theme';
import { confirm, toast } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { getMe, linkHistory, type Me } from '@/lib/api';
import { DEMO_CODE, DEMO_EMAIL, backend } from '@/lib/backend';
import { pickPlayerCardData } from '@/lib/player-photo';
import { checkPseudo } from '@/lib/pseudo';
import { sessionChanged } from '@/lib/session';
import { getCareersCached } from '@/lib/career';
import { enablePush } from '@/lib/push';
import { POSITIONS, type Position } from '@/lib/types';
import { isValidPhone, savePhone } from '@/lib/phone';
import { cleanBirthday, showBirthday } from '@/lib/birthday';

/** Ouvre un e-mail tout prêt pour demander un code d'invitation à la FIFAC. */
function askInviteCode() {
  const subject = encodeURIComponent("Demande de code d'invitation FIFAC");
  const body = encodeURIComponent(
    "Salam la FIFAC,\n\nJ'aimerais rejoindre la communauté sur l'appli. Pouvez-vous m'envoyer un code d'invitation ?\n\nPrénom et nom :\nTéléphone :\n\nMerci !",
  );
  Linking.openURL(`mailto:${CONTACT_EMAIL}?subject=${subject}&body=${body}`).catch(() =>
    toast('E-mail', `Écris à ${CONTACT_EMAIL} pour demander ton code.`),
  );
}

export default function ProfilTab() {
  const me = useLoad(getMe);
  if (me.loading && !me.data) return <Loading />;
  const m = me.data;
  const changed = () => {
    me.reload();
    sessionChanged();
  };
  if (!m?.userId) return <Login onDone={changed} />;
  if (!m.profile) return <Onboarding me={m} onDone={changed} />;
  return <MyProfile me={m} onChange={me.reload} onSession={changed} />;
}

/* ---------------- Connexion : email puis code ---------------- */

function Login({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [sent, setSent] = useState(false);
  // Compte de vérification d'Apple : mot de passe au lieu du code par e-mail
  const review = email.trim().toLowerCase() === REVIEW_EMAIL;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erreur');
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <T variant="h1">Mon profil</T>
        <View style={{ alignItems: 'center', gap: S.sm, paddingVertical: S.lg }}>
          <Ionicons name="person-circle-outline" size={64} color={C.gold} />
          <T style={{ color: C.muted, textAlign: 'center' }}>
            Connecte-toi pour suivre tes stats, ton palmarès et ta route vers le Hall of Fame.
          </T>
        </View>
        {DEMO_MODE && (
          <Card gold>
            <T variant="small">
              Mode démo : code {DEMO_CODE}. Avec {DEMO_EMAIL}, tu ouvres un profil déjà rempli.
            </T>
          </Card>
        )}
        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="email"
          editable={!sent}
          placeholder="toi@email.fr"
        />
        {review && <Field label="Mot de passe" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" />}
        {sent && (
          <Field
            label="Code reçu par email"
            value={code}
            onChangeText={setCode}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            maxLength={6}
          />
        )}
        {error && <ErrorBox message={error} />}
        {review ? (
          <Button
            title="Se connecter"
            loading={busy}
            disabled={password.length < 6}
            onPress={() =>
              run(async () => {
                await backend.signInWithPassword(email.trim(), password);
                onDone();
              })
            }
          />
        ) : !sent ? (
          <Button
            title="Recevoir mon code"
            loading={busy}
            disabled={!/^\S+@\S+\.\S+$/.test(email.trim())}
            onPress={() =>
              run(async () => {
                await backend.sendCode(email.trim());
                setSent(true);
              })
            }
          />
        ) : (
          <>
            <Button
              title="Se connecter"
              loading={busy}
              disabled={code.trim().length < 6}
              onPress={() =>
                run(async () => {
                  await backend.verifyCode(email.trim(), code.trim());
                  onDone();
                })
              }
            />
            <Button title="Changer d'email" variant="ghost" onPress={() => setSent(false)} />
          </>
        )}
      </Screen>
    </KeyboardAvoidingView>
  );
}

/* ---------------- Création du profil ---------------- */

function Onboarding({ me, onDone }: { me: Me; onDone: () => void }) {
  const [first, setFirst] = useState('');
  const [last, setLast] = useState('');
  const [pseudo, setPseudo] = useState('');
  const [phone, setPhone] = useState('');
  const [birthday, setBirthday] = useState('');
  const [position, setPosition] = useState<Position | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [invite, setInvite] = useState('');
  const [rules, setRules] = useState(false);
  const needCode = !me.isMember;
  const valid =
    first.trim().length >= 2 &&
    last.trim().length >= 2 &&
    pseudo.trim().length >= 2 &&
    isValidPhone(phone) &&
    (!birthday.trim() || !!cleanBirthday(birthday)) &&
    (!needCode || invite.trim().length > 0) &&
    rules;

  const save = async () => {
    if (!me.userId) return;
    setBusy(true);
    setError(null);
    try {
      if (needCode) await backend.rpc('redeem_invite', { code: invite.trim() });
      const p = await checkPseudo(pseudo, me.userId);
      await backend.upsert('profiles', {
        id: me.userId,
        pseudo: p,
        position,
        birthday: cleanBirthday(birthday),
        rules_accepted_at: new Date().toISOString(),
      });
      await backend.upsert('profile_identities', { id: me.userId, first_name: first.trim(), last_name: last.trim() });
      await savePhone(me.userId, phone);
      await linkHistory(me.userId, first.trim(), last.trim()).catch(() => null);
      enablePush().catch(() => {}); // propose les notifications au premier passage
      onDone();
    } catch (e) {
      setError(e instanceof Error ? (e.message.includes('Déjà') ? 'Ce pseudo est déjà pris, choisis-en un autre.' : e.message) : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <T variant="h1">Bienvenue !</T>
        <T style={{ color: C.muted }}>Crée ton profil joueur.</T>
        {needCode && (
          <>
            <Field
              label="Code d'invitation FIFAC"
              value={invite}
              onChangeText={setInvite}
              autoCapitalize="characters"
              autoCorrect={false}
              placeholder="Demande-le à un organisateur"
            />
            <T variant="small" style={{ color: C.faint, marginTop: -S.sm }}>
              L&apos;appli est réservée à la communauté FIFAC.
            </T>
            {/* Quelqu'un qui a trouvé l'appli sur l'App Store sans code : il peut le demander en un geste */}
            <Pressable onPress={askInviteCode} hitSlop={8} accessibilityRole="link">
              <T variant="small" style={{ color: C.gold, fontWeight: '700' }}>
                Pas de code ? Demande-le à la FIFAC ›
              </T>
            </Pressable>
          </>
        )}
        <Row>
          <View style={{ flex: 1 }}>
            <Field label="Prénom" value={first} onChangeText={setFirst} autoComplete="given-name" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Nom" value={last} onChangeText={setLast} autoComplete="family-name" />
          </View>
        </Row>
        <T variant="small" style={{ color: C.faint, marginTop: -S.sm }}>
          Ton prénom et nom te relient à ton palmarès et peuvent apparaître sur ta carte et dans les classements.
        </T>
        <Field
          label="Téléphone"
          value={phone}
          onChangeText={setPhone}
          placeholder="06 12 34 56 78"
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
        />
        <T variant="small" style={{ color: C.faint, marginTop: -S.sm }}>
          Privé : seuls toi et le Président le voyez. Il sert à l&apos;organisation (inscriptions, paiements).
        </T>
        <Field
          label="Anniversaire (jour/mois, facultatif)"
          value={birthday}
          onChangeText={setBirthday}
          placeholder="07/03"
          keyboardType="numbers-and-punctuation"
          maxLength={5}
        />
        <T variant="small" style={{ color: C.faint, marginTop: -S.sm }}>
          Juste le jour et le mois, sans l&apos;année : la FIFAC te le souhaitera 🎂
        </T>
        <Field label="Pseudo (visible par tous)" value={pseudo} onChangeText={setPseudo} maxLength={20} placeholder="Ex. ElMago" />
        <View style={{ gap: S.sm }}>
          <T variant="small" style={{ color: C.muted }}>
            Poste
          </T>
          <Chips value={position} onChange={setPosition} options={POSITIONS.map((p) => ({ value: p, label: p }))} />
        </View>
        {/* Règles de la communauté : obligatoires (contenus publiés par les membres) */}
        <Pressable
          onPress={() => setRules(!rules)}
          style={{ flexDirection: 'row', gap: S.sm, alignItems: 'flex-start' }}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: rules }}>
          <Ionicons name={rules ? 'checkbox' : 'square-outline'} size={24} color={rules ? C.gold : C.muted} />
          <T style={{ flex: 1, color: C.muted }}>
            J&apos;accepte les{' '}
            <Text style={{ color: C.gold, fontWeight: '700' }} onPress={() => router.push('/regles')}>
              règles de la communauté
            </Text>{' '}
            (tolérance zéro pour les contenus abusifs) et la{' '}
            <Text style={{ color: C.gold, fontWeight: '700' }} onPress={() => router.push('/confidentialite')}>
              politique de confidentialité
            </Text>
            .
          </T>
        </Pressable>
        {error && <ErrorBox message={error} />}
        <Button title="Créer mon profil" onPress={save} loading={busy} disabled={!valid} />
      </Screen>
    </KeyboardAvoidingView>
  );
}

/* ---------------- Mon profil ---------------- */

function MyProfile({ me, onChange, onSession }: { me: Me; onChange: () => void; onSession: () => void }) {
  const careers = useLoad(getCareersCached);
  const [editing, setEditing] = useState(false);
  const [pseudo, setPseudo] = useState(me.profile?.pseudo ?? '');
  const [phone, setPhone] = useState(me.phone ?? '');
  const [bday, setBday] = useState(showBirthday(me.profile?.birthday));
  const [bdaySaved, setBdaySaved] = useState(false);
  const [position, setPosition] = useState<Position | null>(me.profile?.position ?? null);
  const c = careers.data?.find((x) => x.profile.id === me.userId);
  const [avatar, setAvatar] = useState<string | null>(null);

  const changePhoto = async () => {
    try {
      const url = await pickPlayerCardData('avatar');
      if (!url) return;
      await backend.update('profiles', me.userId!, { avatar_url: url });
      setAvatar(url);
      onChange();
    } catch (e) {
      toast('Photo', e instanceof Error ? e.message : String(e));
    }
  };

  const save = async () => {
    try {
      const p = await checkPseudo(pseudo, me.userId!);
      if (bday.trim() && !cleanBirthday(bday)) return toast('Anniversaire', 'Écris le jour et le mois, par exemple 07/03.');
      await backend.update('profiles', me.userId!, { pseudo: p, position, birthday: cleanBirthday(bday) });
      if (phone.trim() !== (me.phone ?? '')) await savePhone(me.userId!, phone);
      setEditing(false);
      onChange();
      careers.reload();
    } catch (e) {
      toast(
        'Pseudo',
        e instanceof Error ? (e.message.includes('Déjà') ? 'Ce pseudo est déjà pris, choisis-en un autre.' : e.message) : String(e),
      );
    }
  };

  return (
    <Screen refreshing={careers.refreshing} onRefresh={careers.refresh}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T variant="h1">Mon profil</T>
        <Button title={editing ? 'Fermer' : 'Modifier'} variant="ghost" onPress={() => setEditing(!editing)} style={{ height: 38 }} />
      </Row>
      <DemoBanner />
      <Row>
        <Pressable onPress={changePhoto} accessibilityLabel="Changer ma photo de profil">
          <Avatar name={me.profile?.pseudo ?? '?'} url={avatar ?? me.profile?.avatar_url} size={64} gold />
          <View style={styles.camera}>
            <Ionicons name="camera" size={12} color={C.bg} />
          </View>
        </Pressable>
        <View style={{ flex: 1 }}>
          {me.identity && (
            <T style={{ color: C.muted }}>
              {me.identity.first_name} {me.identity.last_name}
            </T>
          )}
          {!!me.phone && (
            <T variant="small" style={{ color: C.muted }}>
              📱 {me.phone} · privé
            </T>
          )}
          <T variant="small" style={{ color: C.faint }}>
            Photo de profil
          </T>
        </View>
      </Row>

      {/* Demandé une fois : l'anniversaire (jour et mois) */}
      {!editing && !me.profile?.birthday && !bdaySaved && (
        <Card gold style={{ gap: S.sm }}>
          <T style={{ fontWeight: '800' }}>🎂 C&apos;est quand ton anniversaire ?</T>
          <T variant="small" style={{ color: C.muted }}>
            Juste le jour et le mois. Ce jour-là, toute la FIFAC te le souhaitera.
          </T>
          <Row>
            <View style={{ flex: 1 }}>
              <Field
                label="Jour/mois"
                value={bday}
                onChangeText={setBday}
                placeholder="07/03"
                keyboardType="numbers-and-punctuation"
                maxLength={5}
              />
            </View>
            <Button
              title="OK"
              disabled={!cleanBirthday(bday)}
              onPress={async () => {
                await backend.update('profiles', me.userId!, { birthday: cleanBirthday(bday) });
                setBdaySaved(true);
                toast('Noté 🎂', 'La FIFAC ne l’oubliera pas.');
                onChange();
              }}
            />
          </Row>
        </Card>
      )}

      {editing && (
        <Card style={{ gap: S.md }}>
          <Field label="Pseudo" value={pseudo} onChangeText={setPseudo} maxLength={20} />
          <Field
            label="Téléphone (privé : toi et le Président)"
            value={phone}
            onChangeText={setPhone}
            placeholder="06 12 34 56 78"
            keyboardType="phone-pad"
            autoComplete="tel"
          />
          <Field
            label="Anniversaire (jour/mois)"
            value={bday}
            onChangeText={setBday}
            placeholder="07/03"
            keyboardType="numbers-and-punctuation"
            maxLength={5}
          />
          <Chips value={position} onChange={setPosition} options={POSITIONS.map((p) => ({ value: p, label: p }))} />
          <Button title="Enregistrer" onPress={save} disabled={pseudo.trim().length < 2 || !isValidPhone(phone)} />
          <Button
            title="Supprimer mon compte"
            variant="danger"
            icon="trash-outline"
            onPress={() =>
              confirm('Supprimer ton compte ?', 'Ton profil et ton nom seront effacés. Les résultats des matchs restent.', async () => {
                await backend.deleteAccount();
                onSession();
              })
            }
          />
        </Card>
      )}

      {me.refTournaments.length > 0 && (
        <Card gold onPress={() => router.push('/arbitre')}>
          <Row>
            <Ionicons name="flag" size={22} color={C.gold} />
            <View style={{ flex: 1 }}>
              <T variant="label" style={{ color: C.gold }}>
                Tu es arbitre
              </T>
              <T variant="h3">Mes feuilles de match</T>
            </View>
            <Ionicons name="chevron-forward" size={18} color={C.gold} />
          </Row>
        </Card>
      )}

      {c ? c.supporter ? <SupporterView c={c} own /> : <CareerView c={c} own /> : <Loading />}
      {!!c && !c.supporter && !c.referee && !!me.userId && <MySeason c={c} userId={me.userId} />}

      <Button title="Voir le Hall of Fame" icon="star-outline" variant="ghost" onPress={() => router.push('/hall-of-fame')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  camera: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: C.gold,
    borderWidth: 2,
    borderColor: C.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

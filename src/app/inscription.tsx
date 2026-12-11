import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';

import { PayButton } from '@/components/pay-button';
import { Button, Chips, Empty, ErrorBox, Field, Loading, Screen, T } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { getTournaments, submitRegistration } from '@/lib/api';
import { POSITIONS, type Position } from '@/lib/types';

export default function Inscription() {
  const params = useLocalSearchParams<{ t?: string }>();
  const { data, loading } = useLoad(getTournaments);
  const open = data?.filter((t) => t.registrations_open) ?? [];

  const [picked, setTid] = useState<string | null>(params.t ?? null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [position, setPosition] = useState<Position | null>(null);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const tid = picked && open.some((t) => t.id === picked) ? picked : (open[0]?.id ?? null);
  const selected = open.find((t) => t.id === tid);

  if (loading && !data) return <Loading />;
  if (!open.length) return <Empty icon="lock-closed-outline" title="Pas d'inscriptions ouvertes" text="Reviens bientôt !" />;

  if (done) {
    return (
      <Screen contentStyle={{ alignItems: 'center', paddingTop: 80 }}>
        <Ionicons name="checkmark-circle" size={72} color={C.gold} />
        <T variant="h2" style={{ textAlign: 'center' }}>
          Inscription envoyée !
        </T>
        <T style={{ color: C.muted, textAlign: 'center' }}>
          {selected?.price ? 'Dernière étape : règle ton inscription pour la valider.' : 'La FIFAC te recontacte très vite.'}
        </T>
        {!!selected?.price && (
          <View style={{ alignSelf: 'stretch', gap: S.sm }}>
            <PayButton label="Payer mon inscription" price={selected.price} reference={`${name.trim()} – ${selected.name}`} />
          </View>
        )}
        <Button title="Fermer" variant={selected?.price ? 'ghost' : 'gold'} onPress={() => router.back()} style={{ alignSelf: 'stretch' }} />
      </Screen>
    );
  }

  const valid = !!tid && name.trim().length >= 2 && phone.replace(/\D/g, '').length >= 8;

  const submit = async () => {
    if (!tid) return;
    setSending(true);
    setError(null);
    try {
      await submitRegistration({
        tournament_id: tid,
        full_name: name.trim(),
        phone: phone.trim(),
        position,
        message: message.trim() || null,
      });
      setDone(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur lors de l'envoi");
    } finally {
      setSending(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <View style={{ gap: S.sm }}>
          <T variant="small" style={{ color: C.muted }}>
            Tournoi
          </T>
          <Chips value={tid} onChange={setTid} options={open.map((t) => ({ value: t.id, label: t.name }))} />
          {!!selected?.price && (
            <T variant="small" style={{ color: C.gold }}>
              Inscription : {selected.price}, à payer juste après pour la valider.
            </T>
          )}
        </View>
        <Field label="Prénom et nom" value={name} onChangeText={setName} placeholder="Ex. Karim B." autoComplete="name" />
        <Field label="Téléphone" value={phone} onChangeText={setPhone} placeholder="06 12 34 56 78" keyboardType="phone-pad" autoComplete="tel" />
        <View style={{ gap: S.sm }}>
          <T variant="small" style={{ color: C.muted }}>
            Poste préféré
          </T>
          <Chips value={position} onChange={setPosition} options={POSITIONS.map((p) => ({ value: p, label: p }))} />
        </View>
        <Field label="Un mot pour la FIFAC (optionnel)" value={message} onChangeText={setMessage} multiline placeholder="Équipe souhaitée, dispo…" />
        {error && <ErrorBox message={error} />}
        <Button title="Envoyer mon inscription" onPress={submit} disabled={!valid} loading={sending} />
        <T variant="small" style={{ color: C.faint, textAlign: 'center' }}>
          Tes infos servent uniquement à l&apos;organisation des tournois FIFAC.
        </T>
      </Screen>
    </KeyboardAvoidingView>
  );
}

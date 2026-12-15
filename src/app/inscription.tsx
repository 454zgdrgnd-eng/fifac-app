import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';

import { FiveCard } from '@/components/five-card';
import { PaidTag, PayButton } from '@/components/pay-button';
import { Button, Card, Chips, Empty, ErrorBox, Field, Loading, Screen, Segmented, T } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { getMyRegistrations, getTournaments, submitRegistration } from '@/lib/api';
import { getFive, getFives, type FiveBundle } from '@/lib/fives';
import type { Registration, Tournament } from '@/lib/types';
import { AddToCalendar } from '@/components/add-to-calendar';

type Tab = 'tournois' | 'fives';

/** Inscriptions : aux tournois (formulaire) ou aux fives (réserver sa place). */
export default function Inscription() {
  const params = useLocalSearchParams<{ t?: string; five?: string }>();
  const { data, loading } = useLoad(getTournaments);
  const fives = useLoad(getUpcomingFives);
  const mine = useLoad(getMyRegistrations);
  const open = data?.filter((t) => t.registrations_open && !t.test) ?? [];
  const [chosen, setTab] = useState<Tab | null>(params.five ? 'fives' : params.t ? 'tournois' : null);
  if ((loading && !data) || !fives.data) return <Loading />;
  // Par défaut : les tournois s'il y en a d'ouverts, sinon les fives
  const tab: Tab = chosen ?? (open.length ? 'tournois' : 'fives');

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen refreshing={fives.refreshing} onRefresh={fives.refresh}>
        <Segmented<Tab>
          value={tab}
          onChange={setTab}
          options={[
            { value: 'tournois', label: `Tournois${open.length ? ` (${open.length})` : ''}` },
            { value: 'fives', label: `Fives${fives.data.length ? ` (${fives.data.length})` : ''}` },
          ]}
        />
        {tab === 'tournois' ? (
          <TournamentForm open={open} initial={params.t ?? null} mine={mine.data ?? []} onDone={mine.reload} />
        ) : fives.data.length ? (
          <>
            <T variant="small" style={{ color: C.muted, textAlign: 'center' }}>
              Réserve ta place : les premiers inscrits jouent, les suivants passent en liste d&apos;attente.
            </T>
            {fives.data.map((b) => (
              <FiveCard key={b.five.id} b={b} onChange={fives.reload} />
            ))}
          </>
        ) : (
          <Empty
            icon="football-outline"
            title="Aucun five de prévu"
            text="Le prochain five apparaîtra ici dès que la FIFAC l'aura programmé."
          />
        )}
      </Screen>
    </KeyboardAvoidingView>
  );
}

/** Fives à venir, du plus proche au plus lointain. */
async function getUpcomingFives(): Promise<FiveBundle[]> {
  const all = await getFives();
  const next = all
    .filter((f) => new Date(f.date).getTime() > Date.now() - 3 * 3600_000)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 6);
  return (await Promise.all(next.map((f) => getFive(f.id)))).filter(Boolean) as FiveBundle[];
}

function TournamentForm({
  open,
  initial,
  mine,
  onDone,
}: {
  open: Tournament[];
  initial: string | null;
  mine: Registration[];
  onDone: () => void;
}) {
  const [picked, setTid] = useState<string | null>(initial);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const tid = picked && open.some((t) => t.id === picked) ? picked : (open[0]?.id ?? null);
  const selected = open.find((t) => t.id === tid);

  if (!open.length)
    return (
      <Empty icon="lock-closed-outline" title="Pas d'inscriptions ouvertes" text="Aucun tournoi pour l'instant : regarde les fives !" />
    );

  if (done) {
    return (
      <View style={{ alignItems: 'center', paddingTop: 40, gap: S.md }}>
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
        <Button
          title="Fermer"
          variant={selected?.price ? 'ghost' : 'gold'}
          onPress={() => router.back()}
          style={{ alignSelf: 'stretch' }}
        />
      </View>
    );
  }

  // Une seule inscription par compte et par tournoi
  const myReg = tid ? (mine.find((r) => r.tournament_id === tid) ?? null) : null;
  const already = !!myReg;
  const valid = !!tid && !already && name.trim().length >= 2 && phone.replace(/\D/g, '').length >= 8;

  const submit = async () => {
    if (!tid) return;
    setSending(true);
    setError(null);
    try {
      await submitRegistration({
        tournament_id: tid,
        full_name: name.trim(),
        phone: phone.trim(),
        position: null,
        message: message.trim() || null,
      });
      setDone(true);
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur lors de l'envoi");
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <View style={{ gap: S.sm }}>
        <T variant="small" style={{ color: C.muted }}>
          Tournoi
        </T>
        <Chips
          value={tid}
          onChange={setTid}
          options={open.map((t) => ({ value: t.id, label: mine.some((r) => r.tournament_id === t.id) ? `${t.name} ✓` : t.name }))}
        />
        {!!selected?.price && (
          <T variant="small" style={{ color: C.gold }}>
            Inscription : {selected.price}, à payer juste après pour la valider.
          </T>
        )}
      </View>
      {already ? (
        <Card gold style={{ alignItems: 'center', gap: S.sm }}>
          <Ionicons name="checkmark-circle" size={40} color={C.gold} />
          <T style={{ fontWeight: '800', textAlign: 'center' }}>Tu es déjà inscrit à {selected?.name}</T>
          {!!myReg && (
            <T variant="small" style={{ color: C.muted, textAlign: 'center' }}>
              Au nom de {myReg.full_name}
            </T>
          )}
          {!!selected?.price && <PaidTag paid={!!myReg?.paid} />}
          {/* Pas encore payé : on repropose de payer tout de suite */}
          {!!selected?.price && !myReg?.paid && (
            <View style={{ alignSelf: 'stretch', gap: S.sm }}>
              <PayButton label="Payer maintenant" price={selected.price} reference={`${myReg?.full_name ?? ''} – ${selected.name}`} />
            </View>
          )}
          {/* Le tournoi dans le calendrier du téléphone, avec rappels */}
          {!!selected && (
            <View style={{ alignSelf: 'stretch' }}>
              <AddToCalendar title={`${selected.name} · FIFAC`} date={selected.date} durationMin={180} location={selected.location} />
            </View>
          )}
          <T variant="small" style={{ color: C.faint, textAlign: 'center' }}>
            Une seule inscription par compte. Pour inscrire quelqu&apos;un d&apos;autre, il doit le faire depuis son compte, ou demander au
            président.
          </T>
        </Card>
      ) : (
        <>
          <Field label="Prénom et nom" value={name} onChangeText={setName} placeholder="Ex. Karim B." autoComplete="name" />
          <Field
            label="Téléphone"
            value={phone}
            onChangeText={setPhone}
            placeholder="06 12 34 56 78"
            keyboardType="phone-pad"
            autoComplete="tel"
          />
          <Field
            label="Un mot pour la FIFAC (optionnel)"
            value={message}
            onChangeText={setMessage}
            multiline
            placeholder="Équipe souhaitée, dispo…"
          />
        </>
      )}
      {error && <ErrorBox message={error} />}
      {!already && <Button title="Envoyer mon inscription" onPress={submit} disabled={!valid} loading={sending} />}
      <T variant="small" style={{ color: C.faint, textAlign: 'center' }}>
        Tes infos servent uniquement à l&apos;organisation des tournois FIFAC.
      </T>
    </>
  );
}

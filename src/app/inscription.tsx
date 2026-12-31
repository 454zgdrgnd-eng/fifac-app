import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Text, View } from 'react-native';

import { FiveCard } from '@/components/five-card';
import { PaidTag, PayButton } from '@/components/pay-button';
import { Button, Card, Chips, Empty, ErrorBox, Field, Loading, Row, Screen, Segmented, T } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { fmtPrice, getMe, getMyRegistrations, getRegistrationSpots, getTournaments, submitRegistration, type Spots } from '@/lib/api';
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
  const spots = useLoad(getRegistrationSpots);
  const me = useLoad(getMe);
  const open = data?.filter((t) => t.registrations_open && !t.test && !t.selection) ?? [];
  // Compétitions à venir dont les inscriptions sont fermées : affichées avec un cadenas
  const closed = data?.filter((t) => !t.registrations_open && !t.test && !t.selection && t.status === 'a_venir') ?? [];
  const [chosen, setTab] = useState<Tab | null>(params.five ? 'fives' : params.t ? 'tournois' : null);
  if ((loading && !data) || !fives.data || !me.data) return <Loading />;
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
          <TournamentForm
            open={open}
            closed={closed}
            spots={spots.data ?? null}
            initial={params.t ?? null}
            defaultName={me.data.identity ? `${me.data.identity.first_name} ${me.data.identity.last_name}` : ''}
            defaultPhone={me.data.phone ?? ''}
            mine={mine.data ?? []}
            onDone={() => {
              mine.reload();
              spots.reload();
            }}
          />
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
  closed,
  spots,
  initial,
  defaultName,
  defaultPhone,
  mine,
  onDone,
}: {
  defaultName: string;
  defaultPhone: string;
  open: Tournament[];
  closed: Tournament[];
  /** null tant que le nombre d'inscrits n'est pas connu */
  spots: Map<string, Spots> | null;
  initial: string | null;
  mine: Registration[];
  onDone: () => void;
}) {
  const [picked, setTid] = useState<string | null>(initial);
  const [name, setName] = useState(defaultName);
  const [phone, setPhone] = useState(defaultPhone);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [wasFull, setWasFull] = useState(false);

  const all = [...open, ...closed];
  const tid = picked && all.some((t) => t.id === picked) ? picked : (all[0]?.id ?? null);
  const selected = all.find((t) => t.id === tid);
  const isClosed = !!selected && !selected.registrations_open;
  const spot = tid ? spots?.get(tid) : undefined;
  const cap = selected?.capacity ?? null;
  const total = spot?.total ?? 0;
  const known = !!spots; // nombre d'inscrits reçu du serveur
  const full = !!cap && known && total >= cap;
  const price = fmtPrice(selected?.price);

  if (!all.length)
    return (
      <Empty icon="lock-closed-outline" title="Pas d'inscriptions ouvertes" text="Aucun tournoi pour l'instant : regarde les fives !" />
    );

  if (done) {
    return (
      <View style={{ alignItems: 'center', paddingTop: 40, gap: S.md }}>
        <Ionicons name="checkmark-circle" size={72} color={C.gold} />
        <T variant="h2" style={{ textAlign: 'center' }}>
          {wasFull ? "T'es en liste d'attente !" : 'Inscription envoyée !'}
        </T>
        <T style={{ color: C.muted, textAlign: 'center' }}>
          {wasFull
            ? "Si une place se libère, tu passes dans la liste et tu es prévenu tout de suite. Ne paie pas avant d'avoir ta place."
            : selected?.price
              ? 'Dernière étape : règle ton inscription pour la valider.'
              : 'La FIFAC te recontacte très vite.'}
        </T>
        {!!selected?.price && !wasFull && (
          <View style={{ alignSelf: 'stretch', gap: S.sm }}>
            <PayButton
              label="Payer mon inscription"
              price={selected.price}
              what={selected.name.split(/\s+[—–-]\s+/)[0]}
              target={{ kind: 'tournoi', id: selected.id }}
            />
          </View>
        )}
        <Button
          title="Fermer"
          variant={selected?.price && !wasFull ? 'ghost' : 'gold'}
          onPress={() => router.back()}
          style={{ alignSelf: 'stretch' }}
        />
      </View>
    );
  }

  // Une seule inscription par compte et par tournoi
  const myReg = tid ? (mine.find((r) => r.tournament_id === tid) ?? null) : null;
  const already = !!myReg;
  // Ma place dans la liste d'attente (null = j'ai une place)
  const waitRank = already && cap && spot?.myRank && spot.myRank > cap ? spot.myRank - cap : null;
  const valid = !!tid && !already && !isClosed && name.trim().length >= 2 && phone.replace(/\D/g, '').length >= 8;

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
      // Place ou liste d'attente : c'est le serveur qui tranche (l'ordre d'arrivée), on lui redemande
      const fresh = await getRegistrationSpots().catch(() => null);
      const rank = fresh?.get(tid)?.myRank ?? null;
      setWasFull(cap && rank ? rank > cap : full);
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
          options={all.map((t) => ({
            value: t.id,
            label: `${t.registrations_open ? '' : '🔒 '}${t.name}${mine.some((r) => r.tournament_id === t.id) ? ' ✓' : ''}`,
          }))}
        />
        {!!price && !isClosed && !full && !already && (
          <T variant="small" style={{ color: C.gold }}>
            Inscription : {price} par personne, à payer juste après pour la valider.
          </T>
        )}
      </View>
      {/* Places : compteur et jauge (si le président a fixé un nombre de places) */}
      {!!cap && !isClosed && !known && (
        <T variant="small" style={{ color: C.muted }}>
          Calcul des places restantes…
        </T>
      )}
      {!!cap && !isClosed && known && (
        <View style={{ gap: 6 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={{ color: C.text, fontSize: 22, fontWeight: '900' }}>
              {Math.min(total, cap)}/{cap} <Text style={{ color: C.muted, fontSize: 14, fontWeight: '500' }}>inscrits</Text>
            </Text>
            <T variant="small" style={{ color: full ? C.live : C.green, fontWeight: '800' }}>
              {full
                ? `🔒 COMPLET${total > cap ? ` · ${total - cap} en attente` : ''}`
                : `${cap - total} place${cap - total > 1 ? 's' : ''} libre${cap - total > 1 ? 's' : ''}`}
            </T>
          </Row>
          <View style={{ height: 8, borderRadius: 99, backgroundColor: C.cardAlt, overflow: 'hidden' }}>
            <View
              style={{
                height: '100%',
                width: `${Math.min(1, total / cap) * 100}%`,
                backgroundColor: full ? C.live : C.gold,
                borderRadius: 99,
              }}
            />
          </View>
        </View>
      )}
      {already && waitRank ? (
        <Card style={{ alignItems: 'center', gap: S.sm }}>
          <Ionicons name="time-outline" size={40} color={C.gold} />
          <T style={{ fontWeight: '800', textAlign: 'center' }}>Liste d&apos;attente : tu es n°{waitRank}</T>
          <T variant="small" style={{ color: C.muted, textAlign: 'center' }}>
            Si une place se libère, tu passes dans la liste et tu es prévenu tout de suite. Ne paie pas avant d&apos;avoir ta place.
          </T>
        </Card>
      ) : !already && isClosed ? (
        <Card style={{ alignItems: 'center', gap: S.sm, paddingVertical: S.xl }}>
          <Ionicons name="lock-closed" size={48} color={full ? C.live : C.muted} />
          <T variant="h2" style={{ textAlign: 'center', letterSpacing: 1, color: full ? C.live : C.text }}>
            {full ? 'COMPLET' : 'INSCRIPTIONS CLOSES'}
          </T>
          <T variant="small" style={{ color: C.muted, textAlign: 'center' }}>
            {full
              ? `Toutes les places pour ${selected?.name} sont prises : les inscriptions sont closes.`
              : `Les inscriptions pour ${selected?.name} ne sont pas ouvertes. Tu seras prévenu dès qu'elles ouvrent.`}
          </T>
        </Card>
      ) : already ? (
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
              <PayButton
                label="Payer maintenant"
                price={selected.price}
                what={selected.name.split(/\s+[—–-]\s+/)[0]}
                target={{ kind: 'tournoi', id: selected.id }}
              />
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
      {!already && !isClosed && (
        <Button
          title={full ? "M'inscrire en liste d'attente" : 'Envoyer mon inscription'}
          icon={full ? 'lock-closed' : undefined}
          onPress={submit}
          disabled={!valid}
          loading={sending}
        />
      )}
      <T variant="small" style={{ color: C.faint, textAlign: 'center' }}>
        Tes infos servent uniquement à l&apos;organisation des tournois FIFAC.
      </T>
    </>
  );
}

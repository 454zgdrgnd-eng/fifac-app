import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Face } from '@/components/face';
import { PlayerNameInput } from '@/components/profile-picker';
import { Button, Card, Chips, Empty, Field, Loading, Row, Screen, T } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { confirm, toast, useAdminGuard } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { findCareer, getCareersCached, officialName, type Career } from '@/lib/career';
import { normName } from '@/lib/names';
import { getPhones, isValidPhone, openWhatsApp, relanceMessage, withArticle } from '@/lib/phone';
import { addManualRegistration, fmtEuros, fmtPrice, getTournaments, priceAmount } from '@/lib/api';
import { backend } from '@/lib/backend';
import { ClaimsBox } from '@/components/claims-box';
import { addManualFiveSignup, getFive, leaveFive, setPaid } from '@/lib/fives';
import { setArchived } from '@/lib/history';
import type { Five, Identity, Registration, Tournament } from '@/lib/types';

/** Un événement où l'on s'inscrit : un five ou une compétition. */
type Ev = {
  key: string;
  kind: 'five' | 'tournoi';
  id: string;
  label: string;
  date: string | null;
  price: string | null;
  capacity: number | null;
  /** Passé (date dépassée ou compétition terminée) : à archiver quand tout est réglé. */
  past: boolean;
};

/** Une ligne d'inscrit, la même pour les fives et les compétitions. */
type Line = { id: string; name: string; profileId?: string | null; paid: boolean; phone?: string; note?: string | null; waiting?: boolean };

/** Vert WhatsApp. */
const WHATSAPP = '#25D366';

const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : 'date ?');

/** Président : toutes les inscriptions, fives et compétitions, avec qui a payé. */
export default function AdminInscriptions() {
  const ok = useAdminGuard();
  const base = useLoad(async () => {
    const [regs, tournaments, fives, phones, identities, careers] = await Promise.all([
      backend.list<Registration>('registrations', { order: { column: 'created_at' } }),
      getTournaments(),
      backend.list<Five>('fives', { order: { column: 'date' } }).catch(() => [] as Five[]),
      getPhones(),
      backend.list<Identity>('profile_identities').catch(() => [] as Identity[]),
      getCareersCached().catch(() => [] as Career[]),
    ]);
    const now = Date.now();
    const evs: Ev[] = [
      // Les fives pas encore archivés : à venir, ou passés mais pas encore tout réglé
      ...fives
        .filter((f) => !f.archived_at)
        .map((f) => ({
          key: `f:${f.id}`,
          kind: 'five' as const,
          id: f.id,
          label: `${f.kind === 'entrainement' ? 'Entraînement' : 'Five officiel'} · ${day(f.date)}`,
          date: f.date,
          price: f.price,
          capacity: f.capacity,
          past: new Date(f.date).getTime() < now,
        })),
      // Les compétitions qui ont des inscrits ou des inscriptions ouvertes
      ...tournaments
        .filter((t: Tournament) => !t.archived_at && !t.test && (t.registrations_open || regs.some((r) => r.tournament_id === t.id)))
        .map((t: Tournament) => ({
          key: `t:${t.id}`,
          kind: 'tournoi' as const,
          id: t.id,
          label: t.name,
          date: t.date,
          price: t.price ?? null,
          capacity: t.capacity ?? null,
          past: t.status === 'termine' || (!!t.date && new Date(t.date).getTime() < now - 86400_000),
        })),
    ].sort((a, b) => (a.date ?? '9').localeCompare(b.date ?? '9'));
    return { regs, evs, phones, identities, careers };
  });
  const [picked, setPicked] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newProfile, setNewProfile] = useState<string | null>(null);
  const [newPhone, setNewPhone] = useState('');
  const [autoPhone, setAutoPhone] = useState(false);
  const [newPaid, setNewPaid] = useState(false);
  const [busy, setBusy] = useState(false);
  const [relance, setRelance] = useState(false);
  const [sent, setSent] = useState<Set<string>>(new Set());
  const ev = base.data?.evs.find((e) => e.key === picked) ?? base.data?.evs[0] ?? null;
  const five = useLoad(async () => (ev?.kind === 'five' ? getFive(ev.id) : null), [ev?.key]);

  if (!ok || !base.data) return <Loading />;
  if (!base.data.evs.length)
    return (
      <Screen>
        <Empty
          icon="people-outline"
          title="Aucune inscription en cours"
          text="Les fives et compétitions archivés sont dans l'Historique."
        />
        <Button title="Historique" icon="archive-outline" variant="ghost" onPress={() => router.push('/admin/historique')} />
      </Screen>
    );
  const reload = () => {
    base.reload();
    five.reload();
  };

  const phoneOf = (uid: string | null) => (uid ? base.data!.phones.find((p) => p.id === uid)?.phone : undefined);
  // Inscrits importés (nom seulement) : on retrouve leur compte par le prénom et le nom, puis le numéro de leur profil
  const phoneByName = (name: string) => {
    const k = normName(name);
    const id =
      base.data!.identities.find((i) => normName(`${i.first_name} ${i.last_name}`) === k)?.id ??
      // sinon par son nom officiel (carte), son pseudo ou son ancien nom
      findCareer(base.data!.careers, { name })?.profile.id;
    return id && !id.startsWith('n:') ? phoneOf(id) : undefined;
  };
  // Ajout à la main : numéro repris tout seul du compte du joueur
  const phoneFor = (name: string, pid: string | null) => (pid && !pid.startsWith('n:') ? phoneOf(pid) : undefined) ?? phoneByName(name);
  // Relance WhatsApp : message déjà écrit, il reste à appuyer sur Envoyer
  const price = fmtPrice(ev?.price);
  const whatsapp = (l: Line) => {
    if (!l.phone) return;
    const msg = !l.paid && price && ev ? relanceMessage(l.name, ev.kind === 'five' ? 'five' : ev.label, ev.date, price) : '';
    openWhatsApp(l.phone, msg)
      .then(() => setSent((x) => new Set(x).add(l.id)))
      .catch(() => toast('WhatsApp', "Impossible d'ouvrir WhatsApp sur ce téléphone."));
  };
  const lines: Line[] =
    ev?.kind === 'five'
      ? [
          ...(five.data?.confirmed ?? []).map((s) => ({
            id: s.id,
            name: s.pseudo,
            profileId: s.user_id,
            paid: !!s.paid,
            phone: phoneOf(s.user_id),
            note: s.guest_name ? 'Ajouté par le président' : null,
          })),
          ...(five.data?.waitlist ?? []).map((s) => ({
            id: s.id,
            name: s.pseudo,
            profileId: s.user_id,
            paid: !!s.paid,
            phone: phoneOf(s.user_id),
            waiting: true,
          })),
        ]
      : base.data.regs
          .filter((r) => r.tournament_id === ev?.id)
          .map((r, i) => ({
            id: r.id,
            // Nom corrigé par le Président (nom de la carte) plutôt que celui tapé à l'inscription
            name: officialName(base.data!.careers, r.full_name, r.user_id),
            paid: !!r.paid,
            phone: [r.phone, phoneOf(r.user_id ?? null), phoneByName(r.full_name)].find((x): x is string => !!x && isValidPhone(x)),
            note: r.manual ? 'Ajouté par le président' : r.message,
            // Places limitées : au-delà, liste d'attente (le premier passe automatiquement si quelqu'un est retiré)
            waiting: !!ev?.capacity && i >= ev.capacity,
          }));
  const paid = lines.filter((l) => l.paid && !l.waiting).length;
  const inList = lines.filter((l) => !l.waiting).length;
  const waiting = lines.length - inList;
  const unpaidLines = lines.filter((l) => !l.paid && !l.waiting);
  const unit = priceAmount(ev?.price);

  const togglePaid = async (l: Line) => {
    try {
      if (ev?.kind === 'five') await setPaid(l.id, !l.paid);
      else await backend.update('registrations', l.id, { paid: !l.paid });
      reload();
    } catch (e) {
      toast('Erreur', String(e));
    }
  };
  // Ajout à la main : quelqu'un qui s'inscrit par téléphone, ou sans compte
  const addManual = async () => {
    if (!ev) return;
    setBusy(true);
    try {
      if (ev.kind === 'five')
        await addManualFiveSignup(ev.id, newName, newProfile && !newProfile.startsWith('n:') ? newProfile : null, newPaid);
      else await addManualRegistration(ev.id, newName, newPhone, newPaid, newProfile);
      toast('Inscrit ajouté', `${newName.trim()} est dans la liste.`);
      setNewName('');
      setNewProfile(null);
      setNewPhone('');
      setAutoPhone(false);
      setNewPaid(false);
      setAdding(false);
      reload();
    } catch (e) {
      toast('Oups', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  // Archiver : le five (ou la compétition) sort des inscriptions et des alertes, et reste dans l'historique
  const archive = () => {
    if (!ev) return;
    const left = unpaidLines.length;
    confirm(
      left && ev.price
        ? `${left} n'${left > 1 ? 'ont' : 'a'} pas encore payé`
        : `Archiver ${ev.kind === 'five' ? 'ce five' : 'cette compétition'} ?`,
      left && ev.price
        ? `Archiver quand même ${ev.label} ? Tu le retrouveras dans l'Historique (et tu pourras le désarchiver).`
        : `${ev.label} sort des inscriptions et reste dans l'Historique.`,
      async () => {
        try {
          await setArchived(ev.kind, ev.id, true);
          toast('Archivé 🗄️', ev.label);
          setPicked(null);
          base.reload();
        } catch (e) {
          toast('Erreur', e instanceof Error ? e.message : String(e));
        }
      },
    );
  };

  const remove = (l: Line) =>
    confirm(`Retirer ${l.name} ?`, '', async () => {
      try {
        if (ev?.kind === 'five') await leaveFive(l.id);
        else await backend.remove('registrations', l.id);
        reload();
      } catch (e) {
        toast('Erreur', String(e));
      }
    });

  return (
    <Screen refreshing={base.refreshing} onRefresh={reload}>
      <ClaimsBox onChange={reload} />
      <Chips value={ev?.key ?? null} onChange={setPicked} options={base.data.evs.map((e) => ({ value: e.key, label: e.label }))} />
      {ev?.past && (
        <Card gold style={{ gap: S.sm }}>
          <T style={{ fontWeight: '800' }}>{ev.kind === 'five' ? 'Ce five est passé' : 'Cette compétition est terminée'}</T>
          <T variant="small" style={{ color: C.muted }}>
            {ev.price && unpaidLines.length
              ? `Encore ${unpaidLines.length} paiement${unpaidLines.length > 1 ? 's' : ''} à récupérer. Archive quand tout est réglé.`
              : 'Tout est réglé ? Archive-le : il sort des inscriptions et reste dans l’Historique.'}
          </T>
          <Button title="Archiver" icon="archive-outline" variant="ghost" onPress={archive} />
        </Card>
      )}

      <Row style={{ gap: S.md }}>
        <Card style={styles.stat}>
          <Text style={styles.statN}>
            {inList}
            {!!ev?.capacity && <Text style={styles.statSub}>/{ev.capacity}</Text>}
          </Text>
          <T variant="small" style={{ color: C.muted, textAlign: 'center' }}>
            inscrits{waiting ? ` · ${waiting} en attente` : ''}
          </T>
        </Card>
        {!!ev?.price && (
          <Card style={styles.stat}>
            <Text style={[styles.statN, { color: paid === inList ? C.green : C.gold }]}>
              {paid}/{inList}
            </Text>
            <T variant="small" style={{ color: C.muted, textAlign: 'center' }}>
              payés · {fmtPrice(ev.price)} par personne
            </T>
            {unit !== null && (
              <T variant="small" style={{ color: C.text, fontWeight: '700', textAlign: 'center' }}>
                Encaissé : {fmtEuros(paid * unit)} sur {fmtEuros(inList * unit)}
              </T>
            )}
          </Card>
        )}
      </Row>

      {adding ? (
        <Card gold style={{ gap: S.md }}>
          <T style={{ fontWeight: '800' }}>Ajouter une inscription · {ev?.label}</T>
          <PlayerNameInput
            label="Prénom et nom"
            name={newName}
            profileId={newProfile}
            onChange={(n, pid) => {
              setNewName(n);
              setNewProfile(pid);
              const tel = phoneFor(n, pid);
              setNewPhone(tel ?? '');
              setAutoPhone(!!tel);
            }}
          />
          {ev?.kind === 'tournoi' && (
            <>
              <Field
                label="Téléphone (facultatif)"
                value={newPhone}
                onChangeText={(t) => {
                  setNewPhone(t);
                  setAutoPhone(false);
                }}
                keyboardType="phone-pad"
                placeholder="06 12 34 56 78"
              />
              {autoPhone && !!newPhone && (
                <T variant="small" style={{ color: C.green, marginTop: -S.sm }}>
                  📱 Numéro repris de son compte
                </T>
              )}
            </>
          )}
          {!!ev?.price && (
            <Pressable
              onPress={() => setNewPaid(!newPaid)}
              style={[styles.pill, { alignSelf: 'flex-start' }, newPaid && { borderColor: C.green }]}>
              <Ionicons name={newPaid ? 'checkmark-circle' : 'ellipse-outline'} size={16} color={newPaid ? C.green : C.faint} />
              <Text style={[styles.pillText, { color: newPaid ? C.green : C.faint }]}>{newPaid ? 'Déjà payé' : 'Pas encore payé'}</Text>
            </Pressable>
          )}
          <Row style={{ gap: S.sm }}>
            <View style={{ flex: 1 }}>
              <Button title="Annuler" variant="ghost" onPress={() => setAdding(false)} />
            </View>
            <View style={{ flex: 1 }}>
              <Button title="Ajouter" icon="person-add" onPress={addManual} loading={busy} disabled={newName.trim().length < 2} />
            </View>
          </Row>
        </Card>
      ) : (
        <Button title="Ajouter une inscription à la main" icon="person-add-outline" variant="ghost" onPress={() => setAdding(true)} />
      )}

      {/* Relancer les impayés un par un sur WhatsApp */}
      {!!price && unpaidLines.length > 0 && (
        <Card style={{ gap: S.sm }}>
          <Pressable onPress={() => setRelance(!relance)}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Row style={{ gap: S.sm }}>
                <Ionicons name="logo-whatsapp" size={22} color={WHATSAPP} />
                <T style={{ fontWeight: '800' }}>Relancer les impayés ({unpaidLines.length})</T>
              </Row>
              <Ionicons name={relance ? 'chevron-up' : 'chevron-down'} size={18} color={C.muted} />
            </Row>
          </Pressable>
          {relance && (
            <>
              <T variant="small" style={{ color: C.muted }}>
                « Salam {unpaidLines[0].name.split(' ')[0]} 👋 C&apos;est la FIFAC. Ta place pour{' '}
                {withArticle(ev?.kind === 'five' ? 'five' : (ev?.label ?? ''))} n&apos;est pas encore réglée ({price})… » + le lien de
                paiement.
              </T>
              {unpaidLines.map((l) => (
                <Row key={l.id} style={{ justifyContent: 'space-between' }}>
                  <T style={{ flex: 1, fontWeight: '600' }} numberOfLines={1}>
                    {l.name}
                  </T>
                  {l.phone && isValidPhone(l.phone) ? (
                    <Pressable onPress={() => whatsapp(l)} style={[styles.pill, { borderColor: sent.has(l.id) ? C.border : WHATSAPP }]}>
                      <Ionicons name={sent.has(l.id) ? 'checkmark' : 'send'} size={14} color={sent.has(l.id) ? C.faint : WHATSAPP} />
                      <Text style={[styles.pillText, { color: sent.has(l.id) ? C.faint : WHATSAPP }]}>
                        {sent.has(l.id) ? 'Relancé' : 'Envoyer'}
                      </Text>
                    </Pressable>
                  ) : (
                    <T variant="small" style={{ color: C.faint }}>
                      pas de numéro
                    </T>
                  )}
                </Row>
              ))}
            </>
          )}
        </Card>
      )}

      {!lines.length ? (
        <T style={{ color: C.muted, textAlign: 'center' }}>Personne pour l&apos;instant.</T>
      ) : (
        <Card style={{ gap: S.sm, paddingVertical: S.sm }}>
          {lines.map((l, i) => (
            <View key={l.id}>
              {l.waiting && !lines[i - 1]?.waiting && <Text style={styles.wait}>LISTE D&apos;ATTENTE</Text>}
              <Row style={styles.line}>
                <Text style={styles.num}>{l.waiting ? i + 1 - lines.filter((x) => !x.waiting).length : i + 1}</Text>
                <Face name={l.name} id={l.profileId} size={30} />
                <View style={{ flex: 1 }}>
                  <T style={{ fontWeight: '700' }} numberOfLines={1}>
                    {l.name}
                  </T>
                  {!!l.note && (
                    <T variant="small" style={{ color: C.muted }} numberOfLines={1}>
                      {l.note === 'Ajouté par le président' ? l.note : `« ${l.note} »`}
                    </T>
                  )}
                </View>
                {!!ev?.price && !l.waiting && (
                  <Pressable hitSlop={8} onPress={() => togglePaid(l)} style={[styles.pill, l.paid && { borderColor: C.green }]}>
                    <Ionicons name={l.paid ? 'checkmark-circle' : 'ellipse-outline'} size={16} color={l.paid ? C.green : C.faint} />
                    <Text style={[styles.pillText, { color: l.paid ? C.green : C.faint }]}>{l.paid ? 'Payé' : 'À payer'}</Text>
                  </Pressable>
                )}
                {!!l.phone && isValidPhone(l.phone) && (
                  <Pressable hitSlop={10} onPress={() => whatsapp(l)} accessibilityLabel={`WhatsApp à ${l.name}`}>
                    <Ionicons name="logo-whatsapp" size={21} color={sent.has(l.id) ? C.faint : WHATSAPP} />
                  </Pressable>
                )}
                <Pressable hitSlop={10} onPress={() => remove(l)} accessibilityLabel={`Retirer ${l.name}`}>
                  <Ionicons name="close-circle-outline" size={20} color={C.faint} />
                </Pressable>
              </Row>
            </View>
          ))}
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  statN: { color: C.text, fontSize: 26, fontWeight: '900' },
  statSub: { color: C.muted, fontSize: 16, fontWeight: '700' },
  line: { gap: S.md, paddingVertical: 6 },
  num: { color: C.faint, width: 22, fontWeight: '700', fontVariant: ['tabular-nums'] },
  wait: { color: C.faint, fontSize: 11, fontWeight: '800', letterSpacing: 1.2, marginTop: S.sm, marginBottom: 4 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  pillText: { fontSize: 12, fontWeight: '800' },
});

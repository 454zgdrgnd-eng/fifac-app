import { useState } from 'react';

import { TreveBanner } from '@/components/home-parts';
import { Button, Card, Field, Loading, Screen, T } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { confirm, toast, useAdminGuard } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { backend } from '@/lib/backend';
import { getTreve, parseFrDate, repriseLabel, toFrDate, todayParis, type Treve } from '@/lib/treve';

/**
 * Trêve FIFAC, décidée par le Président : dates, message facultatif.
 * Pendant la période, un bandeau s'affiche à l'accueil ; tout le monde est prévenu quand elle est lancée.
 */
export default function AdminTreve() {
  const ok = useAdminGuard();
  const { data, reload } = useLoad(getTreve);
  const [start, setStart] = useState<string | null>(null);
  const [end, setEnd] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!ok || data === undefined) return <Loading />;

  const t = data;
  const startTxt = start ?? toFrDate(t?.starts_on ?? null);
  const endTxt = end ?? toFrDate(t?.ends_on ?? null);
  const msg = message ?? t?.message ?? '';
  const s = parseFrDate(startTxt);
  const e = parseFrDate(endTxt);
  const days = s && e ? Math.round((new Date(`${e}T12:00:00Z`).getTime() - new Date(`${s}T12:00:00Z`).getTime()) / 86_400_000) + 1 : 0;
  const valid = !!s && !!e && days >= 1 && e >= todayParis();
  const draft: Treve = { id: '1', active: true, starts_on: s, ends_on: e, message: msg.trim() || null };
  const running = !!t?.active && !!t.ends_on && t.ends_on >= todayParis();

  const save = async (active: boolean) => {
    setBusy(true);
    try {
      await backend.update(
        'treve',
        '1',
        active ? { active: true, starts_on: s, ends_on: e, message: msg.trim() || null } : { active: false },
      );
      setStart(null);
      setEnd(null);
      setMessage(null);
      reload();
      toast(
        active ? 'Trêve enregistrée ⏸️' : 'Trêve arrêtée',
        active ? 'Le bandeau s’affichera à l’accueil pendant la trêve.' : 'Le bandeau a disparu.',
      );
    } catch (err) {
      toast('Erreur', String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <T variant="small" style={{ color: C.muted }}>
        Pendant la trêve, un bandeau « Trêve FIFAC » s&apos;affiche à l&apos;accueil avec le compte à rebours jusqu&apos;à la reprise. Quand
        tu la lances, tout le monde reçoit une notification.
      </T>

      {running && (
        <Card style={{ gap: 4, borderColor: C.green }}>
          <T style={{ fontWeight: '800', color: C.green }}>Trêve en place</T>
          <T variant="small" style={{ color: C.muted }}>
            Du {toFrDate(t!.starts_on)} au {toFrDate(t!.ends_on)} · reprise le {repriseLabel(t!)}
          </T>
        </Card>
      )}

      <Card style={{ gap: S.md }}>
        <Field
          label="Premier jour de trêve (JJ/MM/AAAA)"
          value={startTxt}
          onChangeText={setStart}
          placeholder="05/01/2027"
          keyboardType="numbers-and-punctuation"
        />
        <Field
          label="Dernier jour de trêve (JJ/MM/AAAA)"
          value={endTxt}
          onChangeText={setEnd}
          placeholder="25/01/2027"
          keyboardType="numbers-and-punctuation"
        />
        {!!startTxt && !!endTxt && (
          <T variant="small" style={{ color: valid ? C.gold : C.live }}>
            {!s || !e
              ? 'Écris les dates comme ceci : 05/01/2027'
              : days < 1
                ? 'Le dernier jour doit être après le premier.'
                : e < todayParis()
                  ? 'Cette trêve est déjà finie.'
                  : `${days} jour${days > 1 ? 's' : ''} de trêve · reprise le ${repriseLabel(draft)}`}
          </T>
        )}
        <Field
          label="Message (facultatif)"
          value={msg}
          onChangeText={setMessage}
          placeholder="Pas de five ni de compétition pour l’instant. Repose tes jambes, ça repart bientôt."
          multiline
          maxLength={200}
        />
      </Card>

      {valid && (
        <>
          <T variant="label">Aperçu</T>
          <TreveBanner t={draft} />
        </>
      )}

      <Button
        title={running ? 'Enregistrer les changements' : 'Lancer la trêve'}
        icon="pause-circle-outline"
        variant="gold"
        disabled={!valid || busy}
        loading={busy}
        onPress={() =>
          running
            ? save(true)
            : confirm(
                'Lancer la trêve ?',
                `Tout le monde va recevoir : « La FIFAC t’annonce une trêve de ${days} jour${days > 1 ? 's' : ''} : reprise le ${repriseLabel(draft)} 💪 »`,
                () => save(true),
              )
        }
      />
      {running && (
        <Button
          title="Arrêter la trêve"
          icon="play-circle-outline"
          variant="ghost"
          disabled={busy}
          onPress={() => confirm('Arrêter la trêve ?', 'Le bandeau disparaît de l’accueil. Personne n’est prévenu.', () => save(false))}
        />
      )}
      {running && (
        <T variant="small" style={{ color: C.faint }}>
          Si tu changes les dates, tout le monde reçoit une nouvelle notification avec la nouvelle reprise.
        </T>
      )}
    </Screen>
  );
}

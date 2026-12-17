import { useState } from 'react';

import { Button, Card, Field, Loading, Screen, T } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { toast, useAdminGuard } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { formatIban, getPaySettings, isValidIban, savePaySettings, type PaySettings } from '@/lib/pay';

/** Président : les coordonnées affichées quand un joueur touche « Payer » (Revolut, Wero, virement). */
export default function AdminPaiement() {
  const ok = useAdminGuard();
  const { data, reload } = useLoad(getPaySettings);
  const [edit, setEdit] = useState<PaySettings | null>(null);
  const [busy, setBusy] = useState(false);
  if (!ok || !data) return <Loading />;
  const v = edit ?? data;
  const set = (k: keyof PaySettings) => (t: string) => setEdit({ ...v, [k]: t });

  const save = async () => {
    if (!isValidIban(v.iban)) return toast('IBAN invalide', 'Vérifie les chiffres : la clé ne correspond pas.');
    if (!/^https:\/\//.test(v.wero_url.trim()) || !/^https:\/\//.test(v.revolut_url.trim()))
      return toast('Lien invalide', 'Les liens Wero et Revolut doivent commencer par https://');
    setBusy(true);
    try {
      await savePaySettings(v);
      setEdit(null);
      reload();
      toast('Enregistré ✅', 'Les joueurs voient les nouvelles coordonnées.');
    } catch (e) {
      toast('Erreur', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <T variant="small" style={{ color: C.muted }}>
        Quand un joueur touche « Payer », il choisit Revolut, Wero ou virement. Ensuite, « J’ai payé » t’envoie une notif : tu vérifies et
        tu le passes en « Payé ».
      </T>
      <Card style={{ gap: S.md }}>
        <Field label="Lien Revolut" value={v.revolut_url} onChangeText={set('revolut_url')} autoCapitalize="none" keyboardType="url" />
        <Field label="Lien Wero" value={v.wero_url} onChangeText={set('wero_url')} autoCapitalize="none" keyboardType="url" />
        <Field label="Titulaire du compte" value={v.holder} onChangeText={set('holder')} maxLength={80} />
        <Field label="IBAN" value={formatIban(v.iban)} onChangeText={set('iban')} autoCapitalize="characters" maxLength={42} />
        <Button title="Enregistrer" icon="checkmark" onPress={save} loading={busy} disabled={!edit} />
      </Card>
      <T variant="small" style={{ color: C.muted }}>
        Ces infos sont visibles par les membres connectés. Un IBAN sert uniquement à recevoir de l’argent.
      </T>
    </Screen>
  );
}

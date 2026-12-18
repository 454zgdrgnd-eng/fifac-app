import Ionicons from '@expo/vector-icons/Ionicons';
import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { C, R, S } from '@/constants/theme';
import { toast } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { fmtPrice, getMe } from '@/lib/api';
import { claimPayment, formatIban, getPaySettings } from '@/lib/pay';

import { Button, T } from './ui';

type Method = 'revolut' | 'wero' | 'virement';

const copy = async (value: string, what: string) => {
  await Clipboard.setStringAsync(value).catch(() => {});
  toast('Copié ✅', what);
};

/**
 * Bouton « Payer » : trois façons de payer la FIFAC (Revolut, Wero, virement),
 * puis « J'ai payé » qui prévient le Président (c'est lui qui valide).
 */
export function PayButton({
  label,
  price,
  what,
  target,
}: {
  label: string;
  price?: string | null;
  what: string;
  /** Ce qu'il paie : le Président valide alors en un geste. */
  target?: { kind: 'five' | 'tournoi'; id: string };
}) {
  const [open, setOpen] = useState(false);
  const [method, setMethod] = useState<Method | null>(null);
  const [sent, setSent] = useState(false);
  const { data: pay } = useLoad(getPaySettings);
  const { data: me } = useLoad(getMe);
  const who = me?.identity ? `${me.identity.first_name} ${me.identity.last_name}`.trim() : (me?.profile?.pseudo ?? '');
  const reference = `FIFAC ${what}${who ? ` – ${who}` : ''}`;
  const amount = price ? fmtPrice(price) : null;

  const choose = (m: Method) => {
    setMethod(m);
    if (m === 'revolut' && pay) Linking.openURL(pay.revolut_url).catch(() => toast('Impossible d’ouvrir Revolut'));
    if (m === 'wero' && pay) Linking.openURL(pay.wero_url).catch(() => toast('Impossible d’ouvrir Wero'));
  };

  const claim = async () => {
    try {
      await claimPayment(reference, method ?? 'revolut', target);
      setSent(true);
      toast('Le Président est prévenu ✅', 'Il vérifie et te passe en « Payé ».');
    } catch (e) {
      toast('Oups', e instanceof Error ? e.message : 'Réessaie dans un instant.');
    }
  };

  if (!open) return <Button title={amount ? `${label} · ${amount}` : label} icon="card-outline" onPress={() => setOpen(true)} />;

  return (
    <View style={styles.box}>
      <View style={styles.head}>
        <T style={{ fontWeight: '800', flex: 1 }}>{amount ? `Payer ${amount}` : 'Payer'}</T>
        <Pressable hitSlop={10} onPress={() => setOpen(false)} accessibilityLabel="Fermer">
          <Ionicons name="close" size={20} color={C.muted} />
        </Pressable>
      </View>

      <CopyLine label="Référence à indiquer" value={reference} />

      <Option
        icon="flash"
        title="Revolut"
        text="Instantané si tu as l’app Revolut"
        active={method === 'revolut'}
        onPress={() => choose('revolut')}
      />
      <Option
        icon="phone-portrait-outline"
        title="Wero"
        text="Depuis l’appli de ta banque"
        active={method === 'wero'}
        onPress={() => choose('wero')}
      />
      <Option
        icon="business-outline"
        title="Virement"
        text="IBAN à copier"
        active={method === 'virement'}
        onPress={() => choose('virement')}
      />

      {(method === 'wero' || method === 'virement') && amount && <CopyLine label="Montant" value={amount} />}
      {method === 'virement' && pay && (
        <>
          <CopyLine label="Titulaire" value={pay.holder} />
          <CopyLine label="IBAN" value={formatIban(pay.iban)} copyValue={pay.iban} />
        </>
      )}

      {!!method && (
        <Button
          title={sent ? 'Président prévenu ✅' : 'J’ai payé'}
          icon={sent ? 'checkmark' : 'paper-plane-outline'}
          variant="ghost"
          disabled={sent}
          onPress={claim}
        />
      )}
      <T variant="small" style={{ color: C.muted, textAlign: 'center' }}>
        Ton paiement est validé par le Président.
      </T>
    </View>
  );
}

function Option({
  icon,
  title,
  text,
  active,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  text: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={[styles.option, active && { borderColor: C.gold }]} accessibilityRole="button">
      <Ionicons name={icon} size={20} color={C.gold} />
      <View style={{ flex: 1 }}>
        <Text style={styles.optTitle}>{title}</Text>
        <Text style={styles.optText}>{text}</Text>
      </View>
      <Ionicons name="chevron-forward" size={16} color={C.muted} />
    </Pressable>
  );
}

function CopyLine({ label, value, copyValue }: { label: string; value: string; copyValue?: string }) {
  return (
    <Pressable onPress={() => copy(copyValue ?? value, label)} style={styles.copy} accessibilityLabel={`Copier ${label}`}>
      <View style={{ flex: 1 }}>
        <Text style={styles.optText}>{label}</Text>
        <Text style={styles.copyValue} selectable>
          {value}
        </Text>
      </View>
      <Ionicons name="copy-outline" size={18} color={C.gold} />
    </Pressable>
  );
}

/** Étiquette « Payé » / « Pas encore payé » (le paiement est validé par la FIFAC). */
export function PaidTag({ paid }: { paid: boolean }) {
  const color = paid ? C.green : C.gold;
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        borderWidth: 1,
        borderColor: color,
        borderRadius: 999,
        paddingHorizontal: 8,
        paddingVertical: 3,
      }}>
      <Ionicons name={paid ? 'checkmark-circle' : 'time-outline'} size={14} color={color} />
      <Text style={{ color, fontWeight: '800', fontSize: 12 }}>{paid ? 'Payé' : 'Pas encore payé'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: S.sm, borderWidth: 1, borderColor: C.border, borderRadius: R.md, padding: S.md },
  head: { flexDirection: 'row', alignItems: 'center' },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: S.md,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: R.md,
    padding: S.md,
  },
  optTitle: { color: C.text, fontWeight: '800', fontSize: 15 },
  optText: { color: C.muted, fontSize: 12 },
  copy: { flexDirection: 'row', alignItems: 'center', gap: S.sm, paddingVertical: 4 },
  copyValue: { color: C.text, fontWeight: '700', fontSize: 15 },
});

import * as WebBrowser from 'expo-web-browser';

import { PAYMENT_URL } from '@/config';
import { C } from '@/constants/theme';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Text, View } from 'react-native';

import { fmtPrice } from '@/lib/api';

import { Button, T } from './ui';

/** Bouton « Payer » : ouvre le lien de paiement Revolut de la FIFAC. */
export function PayButton({ label, price, reference }: { label: string; price?: string | null; reference?: string }) {
  if (!PAYMENT_URL) return null;
  return (
    <>
      <Button
        title={price ? `${label} · ${fmtPrice(price)}` : label}
        icon="card-outline"
        onPress={() => WebBrowser.openBrowserAsync(PAYMENT_URL)}
      />
      <T variant="small" style={{ color: C.muted, textAlign: 'center' }}>
        Paiement par carte, Apple Pay ou Revolut.{reference ? ` Mets « ${reference} » dans le message.` : ''} Ton paiement est validé par la
        FIFAC.
      </T>
    </>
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

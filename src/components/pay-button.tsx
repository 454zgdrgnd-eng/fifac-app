import * as WebBrowser from 'expo-web-browser';

import { PAYMENT_URL } from '@/config';
import { C } from '@/constants/theme';
import { Button, T } from './ui';

/** Bouton « Payer » : ouvre le lien de paiement Revolut de la FIFAC. */
export function PayButton({ label, price, reference }: { label: string; price?: string | null; reference?: string }) {
  if (!PAYMENT_URL) return null;
  return (
    <>
      <Button
        title={price ? `${label} · ${price}` : label}
        icon="card-outline"
        onPress={() => WebBrowser.openBrowserAsync(PAYMENT_URL)}
      />
      <T variant="small" style={{ color: C.muted, textAlign: 'center' }}>
        Paiement par carte, Apple Pay ou Revolut.{reference ? ` Mets « ${reference} » dans le message.` : ''} Ton paiement est validé par la FIFAC.
      </T>
    </>
  );
}

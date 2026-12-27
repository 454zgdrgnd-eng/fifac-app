import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { C, R, S } from '@/constants/theme';
import { toast } from '@/hooks/use-admin';
import { fmtFiveDate, joinFive, leaveFive, type FiveBundle } from '@/lib/fives';
import { PaidTag, PayButton } from './pay-button';
import { daysUntil, fmtPrice } from '@/lib/api';
import { FiveKindBadge } from './five-badge';
import { Button, Card, KindChip, Row, T } from './ui';
import { AddToCalendar } from './add-to-calendar';

/** Carte « prochain five » : places restantes + bouton Je viens. */
export function FiveCard({ b, onChange, compact }: { b: FiveBundle; onChange: () => void; compact?: boolean }) {
  const [busy, setBusy] = useState(false);
  const { five, confirmed, waitlist, mine, myRank } = b;
  const left = five.capacity - confirmed.length;
  const pct = Math.min(1, confirmed.length / five.capacity);
  // Fermé par le président, ou déjà joué : plus d'inscription possible
  const closed = five.status === 'ferme' || new Date(five.date).getTime() < b.now;
  const full = left <= 0;
  // Payé : il ne peut plus se retirer seul, il prévient le président
  const locked = !!mine && !myRank && !!mine.paid;

  const act = async () => {
    setBusy(true);
    try {
      if (mine) await leaveFive(mine.id);
      else await joinFive(five.id);
      onChange();
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (msg.includes('Connecte')) router.push('/profil');
      else toast('Oups', msg.includes('Déjà') ? 'Tu es déjà inscrit.' : msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card
      onPress={compact ? () => router.push(`/five/${five.id}`) : undefined}
      style={[{ gap: S.md, backgroundColor: C.fiveBg, borderColor: closed ? C.border : C.fiveBorder }]}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Row style={{ gap: 6 }}>
          <KindChip kind="five" />
          <FiveKindBadge kind={five.kind} />
        </Row>
        {closed || full ? (
          <View style={[styles.lock, closed && { borderColor: C.border }]}>
            <Ionicons name="lock-closed" size={12} color={closed ? C.muted : C.live} />
            <Text style={[styles.lockText, closed && { color: C.muted }]}>{closed ? 'FERMÉ' : 'COMPLET'}</Text>
          </View>
        ) : (
          <Text style={{ color: C.text, fontWeight: '800', fontSize: 14 }}>{fmtPrice(five.price)}</Text>
        )}
      </Row>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <View style={{ flex: 1, gap: 2 }}>
          <T variant="h3" style={{ textTransform: 'capitalize' }}>
            {fmtFiveDate(five.date)}
          </T>
          {!!five.location && <T style={{ color: C.muted }}>{five.location}</T>}
          {compact && (
            <T variant="small" style={{ color: C.five }}>
              {'Équipe de la semaine'}
            </T>
          )}
        </View>
        {(daysUntil(five.date) ?? -1) >= 0 && (
          <Text style={styles.count}>{daysUntil(five.date) === 0 ? 'Jour J' : `J-${daysUntil(five.date)}`}</Text>
        )}
      </Row>

      <View style={{ gap: 6 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text style={styles.places}>
            {confirmed.length}/{five.capacity} <Text style={styles.placesSub}>joueurs</Text>
          </Text>
          <T variant="small" style={{ color: left > 0 ? C.green : C.live, fontWeight: '700' }}>
            {left > 0
              ? `${left} place${left > 1 ? 's' : ''} libre${left > 1 ? 's' : ''}`
              : `Complet${waitlist.length ? ` · ${waitlist.length} en attente` : ''}`}
          </T>
        </Row>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${pct * 100}%` }, full && { backgroundColor: C.live }]} />
        </View>
      </View>

      {mine && (
        <Row style={{ justifyContent: 'space-between' }}>
          <Row style={{ flex: 1 }}>
            <Ionicons name={myRank ? 'time-outline' : 'checkmark-circle'} size={18} color={myRank ? C.five : C.green} />
            <T style={{ fontWeight: '700' }}>{myRank ? `Liste d'attente · ${myRank === 1 ? '1er' : `${myRank}e`}` : 'Tu es inscrit !'}</T>
          </Row>
          {!myRank && !!five.price && <PaidTag paid={!!mine.paid} />}
        </Row>
      )}

      {/* Pas encore payé : on repropose de payer tout de suite */}
      {mine && !myRank && !!five.price && !mine.paid && !compact && (
        <PayButton
          label="Payer maintenant"
          price={five.price}
          what={`Five ${new Date(five.date).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })}`}
          target={{ kind: 'five', id: five.id }}
        />
      )}

      {/* Inscrit : le five dans le calendrier du téléphone, avec rappels */}
      {mine && !myRank && !compact && (
        <AddToCalendar title="Five FIFAC ⚽" date={five.date} durationMin={90} location={five.location} notes={five.notes} />
      )}

      {!closed && locked && (
        <View style={styles.sheet}>
          <Text style={styles.sheetText}>{'📋 T’es sur la feuille de match.\nUn empêchement ? Préviens le Président.'}</Text>
        </View>
      )}
      {!closed && !locked && (
        <Button
          title={mine ? 'Je ne viens plus' : left > 0 ? 'Je viens' : "M'inscrire en liste d'attente"}
          icon={mine ? 'close-outline' : left > 0 ? 'football' : 'lock-closed'}
          variant={mine ? 'ghost' : 'five'}
          loading={busy}
          onPress={act}
        />
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  places: { color: C.text, fontSize: 24, fontWeight: '900' },
  placesSub: { color: C.muted, fontSize: 14, fontWeight: '500' },
  track: { height: 8, borderRadius: R.pill, backgroundColor: C.cardAlt, overflow: 'hidden' },
  count: { color: C.five, fontSize: 34, fontWeight: '900', letterSpacing: -1 },
  fill: { height: '100%', backgroundColor: C.five, borderRadius: R.pill },
  lock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: R.pill,
    borderWidth: 1,
    borderColor: C.live,
  },
  lockText: { color: C.live, fontSize: 11, fontWeight: '900', letterSpacing: 1 },
  sheet: { padding: S.md, borderRadius: R.md, borderWidth: 1, borderColor: C.fiveBorder, backgroundColor: C.cardAlt },
  sheetText: { color: C.text, fontWeight: '700', textAlign: 'center', lineHeight: 20 },
});

import { StyleSheet, Text, View } from 'react-native';

import { C, S } from '@/constants/theme';
import { confirm, toast } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { backend } from '@/lib/backend';
import { setPaid } from '@/lib/fives';
import type { PaymentClaim } from '@/lib/pay';
import type { FiveSignup, Identity, Profile, Registration } from '@/lib/types';

import { Avatar } from './avatar';
import { Card, Row, T } from './ui';

const METHOD = { revolut: 'Revolut', wero: 'Wero', virement: 'Virement' } as const;

function ago(iso: string) {
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 60) return `il y a ${Math.max(1, min)} min`;
  const h = Math.round(min / 60);
  return h < 24 ? `il y a ${h} h` : new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

/** Président : les joueurs qui disent avoir payé. ✅ Valider le passe en « Payé » ; Refuser le retire de la liste. */
export function ClaimsBox({ onChange }: { onChange: () => void }) {
  const { data, reload } = useLoad(async () => {
    const [claims, profiles, identities] = await Promise.all([
      backend.list<PaymentClaim>('payment_claims', { order: { column: 'created_at', ascending: false } }).catch(() => [] as PaymentClaim[]),
      backend.list<Profile>('profiles').catch(() => [] as Profile[]),
      backend.list<Identity>('profile_identities').catch(() => [] as Identity[]),
    ]);
    return { claims: claims.filter((c) => !c.status), profiles, identities };
  });
  if (!data?.claims.length) return null;

  const nameOf = (uid: string) => {
    const i = data.identities.find((x) => x.id === uid);
    return i ? `${i.first_name} ${i.last_name}`.trim() : (data.profiles.find((p) => p.id === uid)?.pseudo ?? 'Un joueur');
  };

  const validate = async (c: PaymentClaim) => {
    try {
      let done = false;
      if (c.kind === 'five' && c.ref_id) {
        const s = await backend.list<FiveSignup>('five_signups', { eq: { five_id: c.ref_id, user_id: c.user_id } });
        if (s[0]) await setPaid(s[0].id, true);
        done = !!s[0];
      } else if (c.kind === 'tournoi' && c.ref_id) {
        const r = await backend.list<Registration>('registrations', { eq: { tournament_id: c.ref_id, user_id: c.user_id } });
        if (r[0]) await backend.update('registrations', r[0].id, { paid: true });
        done = !!r[0];
      }
      await backend.update('payment_claims', c.id, { status: 'validated' });
      toast(
        done ? 'Payé ✅' : 'Validé',
        done ? `${nameOf(c.user_id)} est passé en « Payé ».` : 'Passe-le en « Payé » dans la liste ci-dessous.',
      );
      reload();
      onChange();
    } catch (e) {
      toast('Oups', e instanceof Error ? e.message : String(e));
    }
  };

  const refuse = (c: PaymentClaim) =>
    confirm('Refuser ?', `${nameOf(c.user_id)} sort de la liste. Il reste « Pas encore payé ».`, async () => {
      await backend.update('payment_claims', c.id, { status: 'refused' });
      reload();
    });

  return (
    <Card gold style={{ gap: S.sm }}>
      <T variant="label" style={{ color: C.gold }}>
        Paiements annoncés · {data.claims.length}
      </T>
      <T variant="small" style={{ color: C.muted }}>
        Ils disent avoir payé. Vérifie sur ton compte, puis valide.
      </T>
      {data.claims.map((c, i) => {
        const name = nameOf(c.user_id);
        return (
          <Row key={c.id} style={[styles.row, i > 0 && styles.sep]}>
            <Avatar name={name} url={data.profiles.find((p) => p.id === c.user_id)?.avatar_url ?? null} size={36} />
            <View style={{ flex: 1 }}>
              <T style={{ fontWeight: '800' }}>{name}</T>
              <T variant="small" style={{ color: C.muted }} numberOfLines={1}>
                {c.label.replace(/^FIFAC\s+/, '').replace(/\s+–\s+.*$/, '')}
              </T>
              <T variant="small" style={{ color: C.muted }}>
                {METHOD[c.method]} · {ago(c.created_at)}
              </T>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 6 }}>
              <Text style={styles.ok} onPress={() => validate(c)}>
                ✅ Valider
              </Text>
              <Text style={styles.no} onPress={() => refuse(c)}>
                Refuser
              </Text>
            </View>
          </Row>
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { gap: S.md, paddingVertical: S.sm, alignItems: 'center' },
  sep: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.border },
  ok: {
    backgroundColor: '#1F6F43',
    color: '#E6FFF0',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    fontWeight: '800',
    overflow: 'hidden',
  },
  no: { color: C.live, fontSize: 12 },
});

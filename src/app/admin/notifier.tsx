import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button, Card, Chips, Field, Loading, Row, Screen, SectionTitle, T } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { confirm, toast, useAdminGuard } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { getHome } from '@/lib/api';
import { backend } from '@/lib/backend';
import type { Five } from '@/lib/types';

/** Où mène la notification quand on la touche : les pages de l'appli, et ce qui arrive (prochain five, compétition, dernier journal). */
type Dest = { value: string; label: string };
const FIXED: Dest[] = [
  { value: '/', label: 'Accueil' },
  { value: '/modifier-profil', label: 'Modifier son profil (photo)' },
  { value: '/inscription', label: 'Inscriptions' },
  { value: '/jeux/pronos', label: 'Pronos' },
  { value: '/jeux', label: 'Jeux' },
  { value: '/journal', label: 'Actu' },
  { value: '/tournois', label: 'Saison' },
  { value: '/classements', label: 'Stats' },
  { value: '/collection', label: 'Collection' },
];
const short = (d: string) => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });

async function destinations(): Promise<Dest[]> {
  const [fives, home] = await Promise.all([
    backend.list<Five>('fives', { order: { column: 'date' } }).catch(() => [] as Five[]),
    getHome().catch(() => null),
  ]);
  const out: Dest[] = [];
  const five = fives.find((f) => !f.archived_at && new Date(f.date).getTime() > Date.now() - 3 * 3600_000);
  if (five) {
    out.push({ value: `/five/${five.id}`, label: `Five du ${short(five.date)}` });
    if (five.kind === 'officiel') out.push({ value: `/ligue/${five.id}`, label: `Équipes du five du ${short(five.date)}` });
  }
  const comp = home?.tournaments.filter((t) => t.status !== 'termine' && t.date).sort((a, b) => (a.date! < b.date! ? -1 : 1))[0];
  if (comp) out.push({ value: `/tournoi/${comp.id}`, label: comp.name });
  if (home?.article) out.push({ value: `/article/${home.article.id}`, label: 'Dernier journal' });
  // Le lien doit rester simple (lettres, chiffres, tirets) : c'est vérifié côté serveur
  return [...out.filter((d) => /^\/[a-z0-9/_-]*$/.test(d.value)), ...FIXED];
}

/** Président : écrire une notification, envoyée à tous les membres. */
export default function Notifier() {
  const ok = useAdminGuard();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [link, setLink] = useState('/');
  const dests = useLoad(destinations);
  const [busy, setBusy] = useState(false);
  // Les derniers messages envoyés à tout le monde
  const last = useLoad(() =>
    backend
      .list<{ id: string; title: string; body: string; created_at: string; user_id: string | null }>('notifications', {
        order: { column: 'created_at', ascending: false },
        limit: 30,
      })
      .then((r) => r.filter((n) => !n.user_id).slice(0, 5))
      .catch(() => []),
  );
  if (!ok) return <Loading />;

  const send = () =>
    confirm('Envoyer à tous les membres ?', `${title.trim()}\n${body.trim()}`, async () => {
      setBusy(true);
      try {
        const n = await backend.rpcValue<number>('president_broadcast', { title: title.trim(), body: body.trim(), url: link });
        toast('Notification envoyée 📣', typeof n === 'number' ? `Partie vers ${n} téléphone${n > 1 ? 's' : ''}.` : undefined);
        setTitle('');
        setBody('');
        last.reload();
      } catch (e) {
        toast('Erreur', e instanceof Error ? e.message : String(e));
      } finally {
        setBusy(false);
      }
    });

  return (
    <Screen
      footer={
        <Button
          title="Envoyer à tous les membres"
          icon="paper-plane"
          loading={busy}
          disabled={!title.trim() || title.length > 80 || body.length > 240}
          onPress={send}
        />
      }>
      <T style={{ color: C.muted }}>Elle arrive sur le téléphone de chaque membre, et reste 30 jours dans la cloche de l&apos;accueil.</T>
      <Field label={`Titre (${title.length}/80)`} value={title} onChangeText={setTitle} maxLength={80} placeholder="🔥 Five ce soir !" />
      <Field
        label={`Message (${body.length}/240)`}
        value={body}
        onChangeText={setBody}
        maxLength={240}
        multiline
        placeholder="Il reste 4 places, dépêchez-vous…"
      />
      <SectionTitle>Quand on la touche, ça ouvre</SectionTitle>
      <Chips<string> wrap value={link} onChange={setLink} options={dests.data ?? FIXED} />

      {/* Aperçu façon écran verrouillé */}
      <SectionTitle>Aperçu</SectionTitle>
      <View style={styles.preview}>
        <View style={styles.appIcon}>
          <Text style={styles.appIconText}>F</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={styles.app}>FIFAC</Text>
            <Text style={styles.now}>maintenant</Text>
          </Row>
          <Text style={styles.pTitle} numberOfLines={1}>
            {title.trim() || 'Titre de ta notification'}
          </Text>
          <Text style={styles.pBody} numberOfLines={3}>
            {body.trim() || 'Ton message…'}
          </Text>
        </View>
      </View>

      {!!last.data?.length && (
        <>
          <SectionTitle>Derniers messages à tous</SectionTitle>
          <Card style={{ gap: S.sm }}>
            {last.data.map((n) => (
              <Row key={n.id} style={{ gap: S.sm, alignItems: 'flex-start' }}>
                <Ionicons name="megaphone-outline" size={16} color={C.gold} style={{ marginTop: 2 }} />
                <View style={{ flex: 1 }}>
                  <T style={{ fontWeight: '700' }} numberOfLines={1}>
                    {n.title}
                  </T>
                  <T variant="small" style={{ color: C.faint }}>
                    {new Date(n.created_at).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                  </T>
                </View>
              </Row>
            ))}
          </Card>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  preview: {
    flexDirection: 'row',
    gap: S.md,
    padding: S.md,
    borderRadius: R.lg,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  appIcon: { width: 38, height: 38, borderRadius: 9, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' },
  appIconText: { color: C.bg, fontWeight: '900', fontSize: 18 },
  app: { color: C.text, fontSize: 12, fontWeight: '700', opacity: 0.8 },
  now: { color: C.muted, fontSize: 12 },
  pTitle: { color: C.text, fontWeight: '800', fontSize: 15, marginTop: 2 },
  pBody: { color: C.text, fontSize: 14, opacity: 0.9 },
});

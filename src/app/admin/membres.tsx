import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Face } from '@/components/face';
import { Card, Chips, Loading, Row, Screen, T, SearchInput } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { useAdminGuard } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { backend } from '@/lib/backend';
import { findCareer, getCareers } from '@/lib/career';
import { normName } from '@/lib/names';
import { getPhones } from '@/lib/phone';
import type { AdminRow, Identity, Member, Profile, Tournament, TournamentReferee } from '@/lib/types';
import { MemberName } from '@/components/member-name';

type Filter = 'tous' | 'semaine' | 'sans_code' | 'inactifs';

interface MemberRow {
  id: string;
  name: string; // prénom et nom
  pseudo: string;
  joinedAt: string | null; // code d'invitation entré
  admin: boolean;
  referee: boolean;
  linked: boolean; // relié à son palmarès d'avant l'appli
  supporter: boolean; // membre qui ne joue pas (pas de carte)
  refStatus: boolean; // statut arbitre (carte Arbitre au lieu de la carte or)
  recent: boolean; // arrivé ces 7 derniers jours
  phone: string | null; // privé : visible seulement par le Président
  lastSeen: string | null; // dernière ouverture de l'appli (privé : Président seul)
}

async function getMembers(): Promise<MemberRow[]> {
  const [profiles, members, ids, admins, refs, careers, phones, tournaments, activity] = await Promise.all([
    backend.list<Profile>('profiles'),
    backend.list<Member>('members').catch(() => [] as Member[]),
    backend.list<Identity>('profile_identities').catch(() => [] as Identity[]),
    backend.list<AdminRow>('admins').catch(() => [] as AdminRow[]),
    backend.list<TournamentReferee>('tournament_referees').catch(() => [] as TournamentReferee[]),
    getCareers(),
    getPhones(),
    backend.list<Tournament>('tournaments').catch(() => [] as Tournament[]),
    backend.list<{ id: string; last_seen_at: string }>('member_activity').catch(() => [] as { id: string; last_seen_at: string }[]),
  ]);
  const weekAgo = Date.now() - 7 * 86_400_000;
  return profiles
    .map((p) => {
      const id = ids.find((i) => i.id === p.id);
      const real = id ? `${id.first_name} ${id.last_name}`.trim() : '';
      return {
        id: p.id,
        name: real || findCareer(careers, { name: p.pseudo, profile_id: p.id })?.cardName || p.pseudo,
        pseudo: p.pseudo,
        joinedAt: members.find((m) => m.id === p.id)?.joined_at ?? null,
        recent: new Date(members.find((m) => m.id === p.id)?.joined_at ?? 0).getTime() > weekAgo,
        admin: admins.some((a) => a.id === p.id),
        referee: refs.some((r) => r.profile_id === p.id && tournaments.some((t) => t.id === r.tournament_id)),
        linked: !!p.player_key,
        supporter: !!careers.find((c) => c.profile.id === p.id)?.supporter,
        refStatus: !!careers.find((c) => c.profile.id === p.id)?.referee,
        phone: phones.find((x) => x.id === p.id)?.phone ?? null,
        lastSeen: activity.find((a) => a.id === p.id)?.last_seen_at ?? null,
      };
    })
    .sort((a, b) => (b.joinedAt ?? '').localeCompare(a.joinedAt ?? '') || a.name.localeCompare(b.name, 'fr'));
}

const INACTIVE_DAYS = 30;
const daysSince = (iso: string | null) => (iso ? Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000) : null);
const isInactive = (m: MemberRow) => !m.admin && (daysSince(m.lastSeen) ?? INACTIVE_DAYS) >= INACTIVE_DAYS;

/** « Actif aujourd'hui », « Actif hier », « Il y a 5 jours », « Il y a 2 mois »… */
function seenLabel(iso: string | null) {
  const d = daysSince(iso);
  if (d === null) return 'Pas encore d’activité enregistrée';
  if (d <= 0) return 'Actif aujourd’hui';
  if (d === 1) return 'Actif hier';
  if (d < 30) return `Actif il y a ${d} jours`;
  const m = Math.floor(d / 30);
  return m < 12 ? `Actif il y a ${m} mois` : 'Actif il y a plus d’un an';
}

const fmt = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

/** Président : toutes les personnes qui ont rejoint l'appli, des plus récentes aux plus anciennes. */
export default function AdminMembres() {
  const ok = useAdminGuard();
  const { data, refresh, refreshing } = useLoad(getMembers);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('tous');
  if (!ok || !data) return <Loading />;

  const thisWeek = data.filter((m) => m.recent).length;
  const noCode = data.filter((m) => !m.joinedAt && !m.admin).length;
  const inactive = data.filter(isInactive).length;
  const nq = normName(q);
  const rows = data
    .filter((m) => !nq || normName(`${m.name} ${m.pseudo}`).includes(nq))
    .filter((m) =>
      filter === 'semaine' ? m.recent : filter === 'sans_code' ? !m.joinedAt && !m.admin : filter === 'inactifs' ? isInactive(m) : true,
    )
    // Inactifs : ceux qui n'ont pas ouvert l'appli depuis le plus longtemps en premier
    .sort((a, b) => (filter === 'inactifs' ? (a.lastSeen ?? '').localeCompare(b.lastSeen ?? '') : 0));

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <Row style={{ gap: S.sm }}>
        <Stat value={data.length} label={data.length > 1 ? 'membres' : 'membre'} />
        <Stat value={thisWeek} label="cette semaine" />
        <Stat value={noCode} label="sans code" />
      </Row>
      <SearchInput
        value={q}
        onChangeText={setQ}
        placeholder="Chercher un nom ou un pseudo"
        placeholderTextColor={C.faint}
        style={styles.search}
      />
      <Chips<Filter>
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'tous', label: 'Tous' },
          { value: 'semaine', label: 'Nouveaux (7 jours)' },
          { value: 'sans_code', label: 'Code pas entré' },
          { value: 'inactifs', label: `Inactifs (${inactive})` },
        ]}
      />
      <Card style={{ gap: 0, paddingVertical: S.xs }}>
        {rows.map((m, i) => (
          <View key={m.id}>
            {i > 0 && <View style={styles.sep} />}
            <Pressable style={styles.row} onPress={() => router.push(`/admin/carte/${m.id}`)}>
              <Face name={m.name} id={m.id} size={40} />
              <View style={{ flex: 1, gap: 2 }}>
                <MemberName userId={m.id} name={m.name} nick={m.pseudo} style={styles.name} nickStyle={styles.nick} numberOfLines={1} />
                <Text style={styles.sub}>
                  {m.joinedAt ? `A rejoint le ${fmt(m.joinedAt)}` : m.admin ? 'Organisateur' : "N'a pas encore entré le code"}
                </Text>
                <Text style={styles.sub}>{m.phone ? `📱 ${m.phone}` : '📱 Pas encore de numéro'}</Text>
                <Text style={[styles.sub, isInactive(m) && { color: C.faint }]}>🕒 {seenLabel(m.lastSeen)}</Text>
                <Row style={{ gap: 6, flexWrap: 'wrap' }}>
                  {m.admin && <Badge text="Président / admin 🪖" gold />}
                  {m.referee && <Badge text="Arbitre" />}
                  {m.linked && <Badge text="Palmarès relié" />}
                  {m.supporter && <Badge text="Supporter 💛" />}
                  {m.refStatus && !m.referee && <Badge text="Arbitre 🟨" />}
                </Row>
              </View>
              <Ionicons name="chevron-forward" size={18} color={C.faint} />
            </Pressable>
          </View>
        ))}
        {!rows.length && <T style={{ color: C.muted, textAlign: 'center', padding: S.lg }}>Personne ici.</T>}
      </Card>
      <T variant="small" style={{ color: C.faint, textAlign: 'center' }}>
        Touche un membre pour voir sa carte, son palmarès et ses droits.
      </T>
    </Screen>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function Badge({ text, gold }: { text: string; gold?: boolean }) {
  return <Text style={[styles.badge, gold && { color: C.bg, backgroundColor: C.gold, borderColor: C.gold }]}>{text}</Text>;
}

const styles = StyleSheet.create({
  stat: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: S.md,
    borderRadius: R.md,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.glass,
  },
  statValue: { color: C.gold, fontSize: 26, fontWeight: '900' },
  statLabel: { color: C.muted, fontSize: 12, fontWeight: '700' },
  search: {
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: R.sm,
    paddingHorizontal: S.md,
    paddingVertical: 10,
    color: C.text,
    backgroundColor: C.cardAlt,
    fontSize: 16,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: S.md },
  sep: { height: 1, backgroundColor: C.border },
  name: { color: C.text, fontWeight: '800', fontSize: 16 },
  nick: { color: C.faint, fontWeight: '600', fontSize: 13 },
  sub: { color: C.muted, fontSize: 13 },
  badge: {
    color: C.gold,
    fontSize: 11,
    fontWeight: '800',
    borderWidth: 1,
    borderColor: C.gold,
    borderRadius: R.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
    overflow: 'hidden',
  },
});

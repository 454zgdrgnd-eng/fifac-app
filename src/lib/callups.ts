import { backend, FriendlyError } from './backend';
import { notifyAll, notifyUsers } from './push';
import type { Callup, CallupPlayer, CallupScorer, Tournament } from './types';
import { unarchiveNames } from './archive';

/**
 * Convocations d'une sélection (Euro 2027…) : le président publie la convocation n°1, n°2…
 * jusqu'à la liste finale, avec les convoqués et les réservistes. Tous les membres les voient et sont prévenus.
 */

export interface CallupView extends Callup {
  players: CallupPlayer[];
  list: CallupPlayer[]; // tous les convoqués (équipe A + équipe B)
  teamA: CallupPlayer[];
  teamB: CallupPlayer[]; // vide quand une seule équipe est convoquée
  reserves: CallupPlayer[];
}

export async function getCallups(tournamentId: string): Promise<{ tournament: Tournament | null; callups: CallupView[] }> {
  const [tournament, callups] = await Promise.all([
    backend.get<Tournament>('tournaments', tournamentId),
    backend.list<Callup>('callups', { eq: { tournament_id: tournamentId } }),
  ]);
  const ids = callups.map((c) => c.id);
  const players = ids.length ? await backend.list<CallupPlayer>('callup_players', { in: { column: 'callup_id', values: ids } }) : [];
  const views = callups
    .map((c) => {
      const ps = players.filter((p) => p.callup_id === c.id).sort((a, b) => a.position - b.position);
      const teamA = ps.filter((p) => p.role === 'liste');
      const teamB = ps.filter((p) => p.role === 'equipe_b');
      return { ...c, players: ps, list: [...teamA, ...teamB], teamA, teamB, reserves: ps.filter((p) => p.role === 'reserviste') };
    })
    .sort((a, b) => b.number - a.number); // la plus récente d'abord
  return { tournament, callups: views };
}

export interface CallupDraft {
  id?: string;
  tournament_id: string;
  final: boolean;
  event_date: string | null;
  location: string;
  message: string;
  opponent: string;
  players: { name: string; profile_id: string | null; role: CallupPlayer['role'] }[];
}

/** Publie une nouvelle convocation (tout le monde est prévenu) ou corrige une convocation existante (sans nouvelle alerte). */
export async function saveCallup(d: CallupDraft, tournamentName: string, existing: CallupView[]) {
  const players = d.players.map((p) => ({ ...p, name: p.name.trim() })).filter((p) => p.name.length >= 2);
  if (!players.some((p) => p.role === 'liste')) throw new FriendlyError('Ajoute au moins un joueur en équipe A.');
  const fields = {
    final: d.final,
    event_date: d.event_date,
    location: d.location.trim() || null,
    message: d.message.trim() || null,
    opponent: d.opponent.trim() || null,
  };
  let id = d.id;
  let number = existing.find((c) => c.id === id)?.number ?? 0;
  if (id) {
    await backend.update('callups', id, fields);
    // Correction : on garde les lignes des joueurs toujours présents (et donc leur réponse ✅ / ❌)
    const before = existing.find((c) => c.id === id)?.players ?? [];
    const key = (n: string) => n.trim().toLowerCase();
    const kept = new Set<string>();
    for (const [i, p] of players.entries()) {
      const old = before.find((o) => !kept.has(o.id) && key(o.name) === key(p.name));
      if (old) {
        kept.add(old.id);
        await backend.update('callup_players', old.id, { role: p.role, position: i, profile_id: p.profile_id ?? old.profile_id });
      } else {
        await backend.insert('callup_players', { callup_id: id, name: p.name, profile_id: p.profile_id, role: p.role, position: i });
      }
    }
    for (const o of before) if (!kept.has(o.id)) await backend.remove('callup_players', o.id);
  } else {
    number = Math.max(0, ...existing.map((c) => c.number)) + 1;
    id = newId();
    await backend.insert('callups', { id, tournament_id: d.tournament_id, number, ...fields, published_at: new Date().toISOString() });
    for (const [i, p] of players.entries()) {
      await backend.insert('callup_players', { callup_id: id, name: p.name, profile_id: p.profile_id, role: p.role, position: i });
    }
  }
  unarchiveNames(players); // convoqués : ils sortent des archives
  if (!d.id) await announce(d, number, tournamentName, players).catch(() => {});
}

export const deleteCallup = async (c: CallupView) => {
  for (const p of c.players) await backend.remove('callup_players', p.id);
  await backend.remove('callups', c.id);
};

const newId = () =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0;
    return (ch === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });

/* ---------- Notifications ---------- */

/** « Euro 2027 — Sélection FIFAC » → « Euro 2027 » ; « l'Euro 2027 » / « la Copa Karim ». */
const shortName = (name: string) => name.split(/\s+[—–-]\s+/)[0].trim();
const withArticle = (name: string, prep: 'pour' | 'à') => {
  const vowel = /^[aeiouyéèh]/i.test(name);
  return prep === 'à' ? (vowel ? `à l'${name}` : `à la ${name}`) : vowel ? `pour l'${name}` : `pour la ${name}`;
};

/**
 * Nouvelle convocation : l'annonce pour tous, puis un message personnel à chaque convoqué
 * (« LE PRÉSIDENT T'A CONVOQUÉ ») et à chaque réserviste (« T'ES DANS LE GROUPE »).
 */
async function announce(d: CallupDraft, number: number, tournamentName: string, players: CallupDraft['players']) {
  const name = shortName(tournamentName);
  const url = `/convocations/${d.tournament_id}`;
  if (d.final) {
    await notifyAll(
      "🏆 C'EST OFFICIEL. LA LISTE FINALE.",
      `Ils vont défendre l'honneur de la FIFAC ${withArticle(name, 'à')}. Découvre les élus 🔥`,
      url,
    );
  } else {
    await notifyAll(
      '🚨 LA LISTE EST TOMBÉE',
      `Convocation n°${number} ${withArticle(name, 'pour')}. Ton nom y est ? Vérifie maintenant 👀`,
      url,
    );
  }
  const two = players.some((p) => p.role === 'equipe_b');
  const when = d.event_date
    ? ` Rassemblement le ${new Date(d.event_date).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })} à ${new Date(
        d.event_date,
      )
        .toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
        .replace(':00', 'h')
        .replace(':', 'h')}.`
    : '';
  const ids = (role: CallupPlayer['role']) => players.filter((p) => p.role === role && p.profile_id).map((p) => p.profile_id!);
  for (const role of ['liste', 'equipe_b'] as const) {
    const team = two ? `Équipe ${role === 'liste' ? 'A' : 'B'} ${withArticle(name, 'pour')}.` : `Convoqué ${withArticle(name, 'pour')}.`;
    await notifyUsers(ids(role), "🎖️ LE PRÉSIDENT T'A CONVOQUÉ", `${team}${when} Ne nous déçois pas 😤`, url);
  }
  await notifyUsers(
    ids('reserviste'),
    "🕐 T'ES DANS LE GROUPE",
    `Réserviste ${withArticle(name, 'pour')}. Reste prêt : un appel et tu entres 🔥`,
    url,
  );
}

/** La dernière convocation publiée il y a moins de 4 jours (bandeau de l'Actu), ou null. */
export async function getRecentCallup(): Promise<{ callup: Callup; tournament: Tournament } | null> {
  const all = await backend.list<Callup>('callups').catch(() => [] as Callup[]);
  const since = Date.now() - 4 * 86400_000;
  const last = all
    .filter((c) => c.published_at && new Date(c.published_at).getTime() > since)
    .sort((a, b) => b.published_at.localeCompare(a.published_at))[0];
  if (!last) return null;
  const tournament = await backend.get<Tournament>('tournaments', last.tournament_id).catch(() => null);
  return tournament ? { callup: last, tournament } : null;
}

/** « 🚨 Convocation n°2 pour l'Euro 2027 » / « 🏆 Liste finale pour l'Euro 2027 ». */
export function callupHeadline(c: Callup, tournamentName: string) {
  const name = shortName(tournamentName);
  return c.final ? `🏆 Liste finale ${withArticle(name, 'pour')}` : `🚨 Convocation n°${c.number} ${withArticle(name, 'pour')}`;
}

/** Le Président publie le score du match : la convocation quitte la une de l'Accueil. */
export async function publishResult(
  c: Callup,
  ours: number,
  theirs: number,
  scorers: CallupScorer[],
  motm: { name: string; profile_id: string | null } | null,
) {
  await backend.update('callups', c.id, {
    our_score: ours,
    their_score: theirs,
    scorers: scorers.filter((s) => s.goals > 0),
    motm_name: motm?.name ?? null,
    motm_profile_id: motm?.profile_id ?? null,
    result_at: new Date().toISOString(),
  });
}

/** « Rayan ×2, Ahmad, Nadir » */
export const scorersLine = (c: Callup) =>
  (c.scorers ?? [])
    .filter((s) => s.goals > 0)
    .map((s) => (s.goals > 1 ? `${s.name} ×${s.goals}` : s.name))
    .join(', ');
/** Retire le résultat (erreur de saisie) : la convocation revient à la une si c'est la dernière. */
export async function clearResult(c: Callup) {
  await backend.update('callups', c.id, {
    our_score: null,
    their_score: null,
    result_at: null,
    scorers: [],
    motm_name: null,
    motm_profile_id: null,
  });
}

/** « FIFAC 3 – 2 Lyon », ou null tant que le résultat n'est pas publié. */
export function resultLine(c: Callup) {
  if (!c.result_at || c.our_score == null || c.their_score == null) return null;
  return `FIFAC ${c.our_score} – ${c.their_score} ${c.opponent || 'Adversaire'}`;
}

/** La convocation à la une de l'Accueil : la dernière d'une sélection, tant que son résultat n'est pas publié. */
export async function getFeaturedCallup(): Promise<{ callup: CallupView; tournament: Tournament } | null> {
  const [all, tournaments] = await Promise.all([
    backend.list<Callup>('callups').catch(() => [] as Callup[]),
    backend.list<Tournament>('tournaments').catch(() => [] as Tournament[]),
  ]);
  // La plus récente de chaque compétition, sans résultat, dans une compétition pas terminée
  const latest = new Map<string, Callup>();
  all.forEach((c) => {
    const cur = latest.get(c.tournament_id);
    if (!cur || c.number > cur.number) latest.set(c.tournament_id, c);
  });
  const c = [...latest.values()]
    .filter((x) => !x.result_at)
    .map((x) => ({ x, t: tournaments.find((t) => t.id === x.tournament_id) }))
    .filter((v) => v.t && v.t.status !== 'termine' && !v.t.test)
    .sort((a, b) => b.x.published_at.localeCompare(a.x.published_at))[0];
  if (!c?.t) return null;
  const players = await backend.list<CallupPlayer>('callup_players', { eq: { callup_id: c.x.id } }).catch(() => [] as CallupPlayer[]);
  const teamA = players.filter((p) => p.role === 'liste');
  const teamB = players.filter((p) => p.role === 'equipe_b');
  const view: CallupView = {
    ...c.x,
    players,
    list: [...teamA, ...teamB],
    teamA,
    teamB,
    reserves: players.filter((p) => p.role === 'reserviste'),
  };
  return { callup: view, tournament: c.t };
}

/* ---------- Réponses des joueurs ---------- */

/** Le joueur répond à sa convocation : ✅ ou ❌ (avec un motif, lu seulement par le Président). Réponse définitive. */
export async function respondCallup(playerRowId: string, answer: 'oui' | 'non', reason?: string) {
  await backend.rpc('respond_callup', { player: playerRowId, answer, reason: reason?.trim() || null });
}

/** Motifs des refus (Président seulement ; vide pour les autres). */
export const getDeclineReasons = () =>
  backend.list<{ id: string; reason: string }>('callup_reasons').catch(() => [] as { id: string; reason: string }[]);

/** Le Président note lui-même une réponse (joueur sans compte, réponse donnée de vive voix…). */
export const setResponse = (playerRowId: string, response: 'oui' | 'non' | null) =>
  backend.update('callup_players', playerRowId, { response, responded_at: response ? new Date().toISOString() : null });

/** Un réserviste prend la place d'un joueur qui a décliné : il est prévenu comme un convoqué. */
export async function promoteReserve(c: CallupView, declined: CallupPlayer, reserve: CallupPlayer, tournamentName: string) {
  await backend.update('callup_players', reserve.id, { role: declined.role, position: declined.position });
  if (!reserve.profile_id) return;
  const name = shortName(tournamentName);
  const team = c.teamB.length
    ? `Équipe ${declined.role === 'liste' ? 'A' : 'B'} ${withArticle(name, 'pour')}.`
    : `Convoqué ${withArticle(name, 'pour')}.`;
  const when = c.event_date ? ` Coup d'envoi le ${dayHour(c.event_date)}.` : '';
  await notifyUsers(
    [reserve.profile_id],
    "🎖️ LE PRÉSIDENT T'A CONVOQUÉ",
    `${team}${when} Ne nous déçois pas 😤`,
    `/convocations/${c.tournament_id}`,
  ).catch(() => {});
}

/** « 15/01 à 20h » */
export const dayHour = (iso: string) =>
  `${new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })} à ${new Date(iso)
    .toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
    .replace(':00', 'h')
    .replace(':', 'h')}`;

/* ---------- Match en direct (Président) ---------- */

/** Coup d'envoi : le score passe en direct sur l'Accueil (pas de notification pendant le match). */
export const startLive = (c: Callup) =>
  backend.update('callups', c.id, { live_at: new Date().toISOString(), our_score: c.our_score ?? 0, their_score: c.their_score ?? 0 });

/** Met à jour le score, nos buteurs et nos cartons pendant le match. */
export const updateLive = (c: Callup, patch: Partial<Pick<Callup, 'our_score' | 'their_score' | 'scorers' | 'cards'>>) =>
  backend.update('callups', c.id, patch);

/** Match en cours : lancé, résultat pas encore publié. */
export const isLive = (c: Callup) => !!c.live_at && !c.result_at;

/** « 🟨 Rayan · 🟥 Ahmad » */
export const cardsLine = (c: Callup) =>
  (c.cards ?? []).map((k) => `${k.color === 'rouge' ? '🟥' : '🟨'} ${k.name.split(' ')[0]}`).join(' · ');

/** Une convocation et ses joueurs (écran de match en direct). */
export async function getCallup(id: string): Promise<{ callup: CallupView; tournament: Tournament | null } | null> {
  const c = await backend.get<Callup>('callups', id);
  if (!c) return null;
  const all = await getCallups(c.tournament_id);
  const callup = all.callups.find((x) => x.id === id);
  return callup ? { callup, tournament: all.tournament } : null;
}

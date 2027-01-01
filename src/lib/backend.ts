import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Directory, File, Paths } from 'expo-file-system';
import { createUploadTask, FileSystemUploadType } from 'expo-file-system/legacy';
import { AppState, Platform } from 'react-native';

import { BALLON_DOR_POINTS, DATASET, DEMO_MODE, MAIN_DOR_POINTS, SUPABASE_ANON_KEY, SUPABASE_URL } from '@/config';
import { createDemoDb, type DemoDb } from './demo-data';
import { createRealDb } from './real-data';
import { setBusy } from './busy';
import { bumpData } from './data-version';
import { prepareUpload } from './media';
import { cacheClear, cacheGet, cachePut, isNetworkError, OFFLINE_MESSAGE, resetServed, setOffline, setOnline, setPing } from './offline';
import { secureSessionStorage } from './secure-session';

export type TableName =
  | 'tournaments'
  | 'teams'
  | 'players'
  | 'matches'
  | 'goals'
  | 'awards'
  | 'articles'
  | 'registrations'
  | 'motm_votes'
  | 'weekly_teams'
  | 'profiles'
  | 'profile_identities'
  | 'profile_phones'
  | 'profile_legacy'
  | 'article_likes'
  | 'article_comments'
  | 'comment_reports'
  | 'tournament_referees'
  | 'five_referees'
  | 'notification_prefs'
  | 'admins'
  | 'fives'
  | 'five_signups'
  | 'member_activity'
  | 'supporters'
  | 'notifications'
  | 'comment_reactions'
  | 'treve'
  | 'five_payments'
  | 'five_ratings'
  | 'predictions'
  | 'manager_leagues'
  | 'manager_members'
  | 'manager_bids'
  | 'manager_squads'
  | 'manager_lineups'
  | 'season_awards'
  | 'player_stats'
  | 'match_private'
  | 'photos'
  | 'photo_likes'
  | 'photo_comments'
  | 'photo_reports'
  | 'members'
  | 'app_settings'
  | 'monthly_awards'
  | 'player_cards'
  | 'card_types'
  | 'special_cards'
  | 'bets'
  | 'bet_entries'
  | 'app_errors'
  | 'president'
  | 'callups'
  | 'callup_players'
  | 'callup_reasons'
  | 'archived_players'
  | 'pay_settings'
  | 'payment_claims'
  | 'season_teams'
  | 'card_reveals'
  | 'card_awards'
  | 'card_seasons'
  | 'manager_tx'
  | 'manager_listings'
  | 'manager_card_bids'
  | 'manager_card_drops'
  | 'manager_journees'
  | 'data_versions'
  | 'five_leagues'
  | 'five_league_matches'
  | 'five_league_goals';

type Row = Record<string, unknown>;

export interface ListOptions {
  eq?: Row;
  in?: { column: string; values: string[] };
  order?: { column: string; ascending?: boolean };
  limit?: number;
  /** Colonnes à lire (Supabase). Par défaut : toutes. */
  columns?: string;
}

export interface Backend {
  list<T>(table: TableName, opts?: ListOptions): Promise<T[]>;
  get<T>(table: TableName, id: string): Promise<T | null>;
  insert(table: TableName, row: Row): Promise<void>;
  update(table: TableName, id: string, patch: Row): Promise<void>;
  remove(table: TableName, id: string): Promise<void>;
  /** Crée ou remplace la ligne ayant cet `id`. */
  upsert(table: TableName, row: Row & { id: string }): Promise<void>;

  /** Envoie un code de connexion par email. */
  sendCode(email: string): Promise<void>;
  /** Vérifie le code ; crée le compte s'il n'existe pas. */
  verifyCode(email: string, code: string): Promise<void>;
  /** Compte de vérification d'Apple seulement (mot de passe). */
  signInWithPassword(email: string, password: string): Promise<void>;
  userId(): Promise<string | null>;
  /** Prévient quand on se connecte, se déconnecte ou que la session est renouvelée. */
  onAuthChange(cb: () => void): () => void;
  signOut(): Promise<void>;
  /** Le Président (tous les droits). */
  isAdmin(): Promise<boolean>;
  /** Admin 🪖 ou Président : modération du fil, Temps forts, notes du five. */
  isStaff(): Promise<boolean>;
  /** Supprime définitivement le compte (exigé par Apple). */
  deleteAccount(): Promise<void>;
  /** Appelle une fonction de la base (notifications…). */
  rpc(name: string, args?: Row): Promise<void>;
  /** Fonction serveur qui renvoie des lignes (ex. bonus privés de la saison). */
  rpcRows<T>(name: string, args?: Row): Promise<T[]>;
  /** Appelle une fonction de la base et renvoie sa valeur (jamais mise en cache). */
  rpcValue<T>(name: string, args?: Row): Promise<T | null>;
  /** Envoie un fichier (vidéo) et renvoie son adresse publique. */
  upload(bucket: string, path: string, uri: string, contentType: string): Promise<string>;
}

export class FriendlyError extends Error {}

/* ------------------------------------------------------------------ */
/* Supabase                                                           */
/* ------------------------------------------------------------------ */

function supabaseBackend(): Backend {
  const sb: SupabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      // Session dans le trousseau chiffré de l'iPhone (et non en clair)
      storage: Platform.OS === 'web' ? undefined : secureSessionStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  });

  // Renouvelle la session quand l'appli revient au premier plan, et pas en arrière-plan (conseil Supabase)
  if (Platform.OS !== 'web') {
    AppState.addEventListener('change', (state) => {
      if (state === 'active') sb.auth.startAutoRefresh();
      else sb.auth.stopAutoRefresh();
    });
  }

  /** Utilisateur de la session enregistrée sur le téléphone (quand le réseau ne répond pas encore). */
  const storedUserId = async (): Promise<string | null> => {
    try {
      const key = `sb-${new URL(SUPABASE_URL).hostname.split('.')[0]}-auth-token`;
      const raw = Platform.OS === 'web' ? globalThis.localStorage?.getItem(key) : await secureSessionStorage.getItem(key);
      const saved = raw ? JSON.parse(raw) : null;
      return saved?.user?.id ?? saved?.currentSession?.user?.id ?? null;
    } catch {
      return null;
    }
  };

  const fail = (error: { message: string; code?: string } | null) => {
    if (!error) return;
    if (isNetworkError(error)) {
      setOffline();
      throw new FriendlyError(OFFLINE_MESSAGE);
    }
    if (error.code === '23505') throw new FriendlyError('Déjà enregistré.');
    throw new FriendlyError(error.message);
  };

  // Lecture : gardée sur le téléphone ; sans réseau, on ressert la dernière version
  type Res = { data: unknown; error: { message: string; code?: string } | null };
  const read = async <T>(key: string, run: () => PromiseLike<Res>): Promise<T> => {
    let res: Res;
    try {
      res = await run();
    } catch (e) {
      res = { data: null, error: { message: e instanceof Error ? e.message : String(e) } };
    }
    if (res.error && isNetworkError(res.error)) {
      setOffline();
      const saved = await cacheGet<T>(key);
      if (saved !== undefined) return saved;
      throw new FriendlyError(OFFLINE_MESSAGE);
    }
    fail(res.error);
    setOnline();
    resetServed();
    cachePut(key, res.data);
    return res.data as T;
  };
  setPing(async () => {
    const { error } = await sb.from('data_versions').select('id').limit(1);
    return !error || !isNetworkError(error);
  });

  return {
    async list<T>(table: TableName, opts: ListOptions = {}) {
      const data = await read<T[] | null>(`list:${table}:${JSON.stringify(opts)}`, () => {
        let q = sb.from(table).select(opts.columns ?? '*');
        if (opts.eq) for (const [k, v] of Object.entries(opts.eq)) q = q.eq(k, v as string);
        if (opts.in) q = q.in(opts.in.column, opts.in.values);
        if (opts.order) q = q.order(opts.order.column, { ascending: opts.order.ascending ?? true, nullsFirst: false });
        if (opts.limit) q = q.limit(opts.limit);
        return q as unknown as PromiseLike<Res>;
      });
      return (data ?? []) as T[];
    },
    async get<T>(table: TableName, id: string) {
      const data = await read<T | null>(
        `get:${table}:${id}`,
        () => sb.from(table).select('*').eq('id', id).maybeSingle() as unknown as PromiseLike<Res>,
      );
      return (data ?? null) as T | null;
    },
    async insert(table, row) {
      const { error } = await sb.from(table).insert(row);
      fail(error);
    },
    async update(table, id, patch) {
      const { error } = await sb.from(table).update(patch).eq('id', id);
      fail(error);
    },
    async remove(table, id) {
      const { error } = await sb.from(table).delete().eq('id', id);
      fail(error);
    },
    async upsert(table, row) {
      const { error } = await sb.from(table).upsert(row);
      fail(error);
    },
    async sendCode(email) {
      const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
      if (error) throw new FriendlyError(isNetworkError(error) ? OFFLINE_MESSAGE : "Impossible d'envoyer le code. Vérifie l'email.");
    },
    async verifyCode(email, code) {
      const { error } = await sb.auth.verifyOtp({ email, token: code, type: 'email' });
      if (error) throw new FriendlyError('Code incorrect ou expiré.');
    },
    async signInWithPassword(email, password) {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw new FriendlyError('E-mail ou mot de passe incorrect.');
    },
    async userId() {
      // Au retour dans l'appli, le réseau peut mettre une seconde à revenir : la session expirée n'est pas
      // encore renouvelée. On réessaie au lieu d'afficher « Connecte-toi » à quelqu'un qui est connecté.
      for (let i = 0; i < 3; i++) {
        const { data, error } = await sb.auth.getSession();
        if (data.session) return data.session.user.id;
        if (!error) return null; // vraiment pas connecté
        await new Promise((r) => setTimeout(r, 700 * (i + 1)));
      }
      return storedUserId();
    },
    onAuthChange(cb) {
      const { data } = sb.auth.onAuthStateChange((event) => {
        if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'TOKEN_REFRESHED') cb();
      });
      return () => data.subscription.unsubscribe();
    },
    async signOut() {
      await sb.auth.signOut();
      await cacheClear();
    },
    async deleteAccount() {
      const { error } = await sb.rpc('delete_my_account');
      fail(error);
      await sb.auth.signOut();
    },
    async rpc(name, args) {
      const { error } = await sb.rpc(name, args ?? {});
      fail(error);
    },
    async rpcValue<T>(name: string, args?: Row) {
      const { data, error } = await sb.rpc(name, args ?? {});
      if (error) throw new FriendlyError(error.message);
      return (data ?? null) as T | null;
    },
    async rpcRows<T>(name: string, args?: Row) {
      const data = await read<T[] | null>(
        `rpc:${name}:${JSON.stringify(args ?? {})}`,
        () => sb.rpc(name, args ?? {}) as unknown as PromiseLike<Res>,
      );
      return (data ?? []) as T[];
    },
    async upload(bucket, rawPath, rawUri, rawType) {
      // Photo ou vidéo compressée juste avant l'envoi (moins de place sur le serveur, envoi plus rapide)
      const { path, uri, contentType, busy } = await prepareUpload(bucket, rawPath, rawUri, rawType);
      try {
        if (Platform.OS !== 'web' && uri.startsWith('file:')) {
          // Envoi natif par iOS / Android (le fichier n'est pas chargé en mémoire) : bien plus solide en 4G/5G,
          // avec la progression en % pour les vidéos et 3 essais si la connexion saute.
          const { data } = await sb.auth.getSession();
          await nativeUpload(bucket, path, uri, contentType, data.session?.access_token ?? SUPABASE_ANON_KEY);
        } else {
          const body = await (await fetch(uri)).arrayBuffer();
          const { error } = await sb.storage.from(bucket).upload(path, body, { contentType, upsert: false });
          if (error) throw new FriendlyError(`Envoi impossible : ${error.message}`);
        }
        return sb.storage.from(bucket).getPublicUrl(path).data.publicUrl;
      } finally {
        if (busy) setBusy(null);
      }
    },
    async isAdmin() {
      // Même règle que le serveur : le Président (ou, tant qu'il n'est pas désigné, tout admin)
      const data = await read<boolean>('rpc:is_admin', () => sb.rpc('is_admin') as unknown as PromiseLike<Res>).catch(() => false);
      return data === true;
    },
    async isStaff() {
      const data = await read<boolean>('rpc:is_staff', () => sb.rpc('is_staff') as unknown as PromiseLike<Res>).catch(() => false);
      return data === true;
    },
  };
}

/** Envoi d'un fichier vers Supabase Storage par le téléphone lui-même, avec progression et nouveaux essais. */
async function nativeUpload(bucket: string, path: string, uri: string, contentType: string, token: string) {
  const video = contentType.startsWith('video/');
  const url = `${SUPABASE_URL}/storage/v1/object/${bucket}/${path.split('/').map(encodeURIComponent).join('/')}`;
  let lastError = '';
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const task = createUploadTask(
        url,
        uri,
        {
          httpMethod: 'POST',
          uploadType: FileSystemUploadType.BINARY_CONTENT,
          headers: { Authorization: `Bearer ${token}`, apikey: SUPABASE_ANON_KEY, 'Content-Type': contentType, 'x-upsert': 'false' },
        },
        (p) => {
          if (!video || !p.totalBytesExpectedToSend) return;
          const pct = Math.min(99, Math.round((p.totalBytesSent / p.totalBytesExpectedToSend) * 100));
          setBusy(`Envoi de la vidéo… ${pct} %${attempt > 1 ? ` (essai ${attempt}/3)` : ''}`);
        },
      );
      const res = await task.uploadAsync();
      if (!res) throw new Error('Envoi annulé');
      if (res.status >= 200 && res.status < 300) return;
      // Déjà arrivé (la réponse d'un essai précédent s'est perdue) : c'est bon.
      if (res.status === 409 || /already exists|Duplicate/i.test(res.body)) return;
      let msg = `erreur ${res.status}`;
      try {
        msg = (JSON.parse(res.body) as { message?: string }).message ?? msg;
      } catch {}
      if (res.status === 413 || /exceeded the maximum/i.test(msg))
        throw new FriendlyError('Fichier trop lourd : choisis un passage plus court.');
      if (res.status < 500) throw new FriendlyError(`Envoi impossible : ${msg}`);
      lastError = msg;
    } catch (e) {
      if (e instanceof FriendlyError) throw e;
      lastError = e instanceof Error ? e.message : String(e);
    }
    if (attempt < 3) {
      if (video) setBusy(`Connexion perdue, nouvel essai (${attempt + 1}/3)…`);
      await new Promise((r) => setTimeout(r, 1500 * attempt));
    }
  }
  throw new FriendlyError(`Connexion perdue pendant l’envoi. Réessaie en Wi-Fi. (${lastError})`);
}

/* ------------------------------------------------------------------ */
/* Démo (en mémoire)                                                  */
/* ------------------------------------------------------------------ */

export const DEMO_CODE = '000000';
/** En démo, cet email ouvre un profil déjà rempli. */
export const DEMO_EMAIL = 'demo@fifac.fr';

function demoBackend(): Backend {
  const db: DemoDb = DATASET === 'demo' ? createDemoDb() : createRealDb();
  // Session démo gardée sur le téléphone (comme une vraie session)
  const USER_KEY = 'fifac.demo_user';
  let user: string | null | undefined;
  const loadUser = async () => {
    if (user === undefined) user = (await AsyncStorage.getItem(USER_KEY)) ?? null;
    return user;
  };
  const setUser = async (u: string | null) => {
    user = u;
    if (u) await AsyncStorage.setItem(USER_KEY, u);
    else await AsyncStorage.removeItem(USER_KEY);
  };
  let n = 1000;
  const wait = () => new Promise((r) => setTimeout(r, 120));
  const tbl = (t: TableName) => db[t] as unknown as Row[];

  // Tout ce qu'on ajoute ou modifie est gardé sur le téléphone (journal rejoué au démarrage),
  // pour retrouver son compte, son profil et ses ajouts après avoir fermé l'app.
  type Op =
    | { k: 'insert'; t: TableName; row: Row }
    | { k: 'update'; t: TableName; id: string; patch: Row }
    | { k: 'remove'; t: TableName; id: string }
    | { k: 'upsert'; t: TableName; row: Row }
    | { k: 'member'; id: string; at: string }
    | { k: 'deleteAccount'; id: string };
  const JOURNAL_KEY = 'fifac.demo_journal.v1';
  let journal: Op[] = [];
  const apply = (op: Op) => {
    switch (op.k) {
      case 'insert':
        tbl(op.t).push({ ...op.row });
        break;
      case 'update': {
        const r = tbl(op.t).find((x) => x.id === op.id);
        if (r) Object.assign(r, op.patch);
        break;
      }
      case 'remove': {
        const rows = tbl(op.t);
        const i = rows.findIndex((x) => x.id === op.id);
        if (i >= 0) rows.splice(i, 1);
        // Comme sur le serveur (on delete cascade) : une compétition supprimée emporte ses arbitres, inscriptions, convocations…
        if (op.t === 'tournaments') {
          (['tournament_referees', 'registrations', 'callups', 'teams', 'matches'] as TableName[]).forEach((t) => {
            const r = tbl(t) as { tournament_id?: string }[];
            for (let k = r.length - 1; k >= 0; k--) if (r[k].tournament_id === op.id) r.splice(k, 1);
          });
        }
        break;
      }
      case 'upsert': {
        const rows = tbl(op.t);
        const i = rows.findIndex((x) => x.id === op.row.id);
        if (i >= 0) rows[i] = { ...rows[i], ...op.row };
        else rows.push({ ...op.row });
        break;
      }
      case 'member':
        if (!db.members.some((m) => m.id === op.id)) db.members.push({ id: op.id, joined_at: op.at });
        break;
      case 'deleteAccount':
        (['profiles', 'profile_identities', 'profile_phones', 'profile_legacy', 'members'] as TableName[]).forEach((t) => {
          const rows = tbl(t);
          const i = rows.findIndex((x) => x.id === op.id);
          if (i >= 0) rows.splice(i, 1);
        });
        db.players.forEach((p) => p.profile_id === op.id && (p.profile_id = null));
        break;
    }
  };
  const ready = (async () => {
    try {
      journal = JSON.parse((await AsyncStorage.getItem(JOURNAL_KEY)) ?? '[]') as Op[];
    } catch {
      journal = [];
    }
    journal.forEach((op) => {
      try {
        apply(op);
      } catch {
        // une opération qui ne s'applique plus est ignorée
      }
      if (op.k === 'insert' || op.k === 'upsert') {
        const m = /^demo-(\d+)$/.exec(String(op.row.id ?? ''));
        if (m) n = Math.max(n, Number(m[1]) + 1);
      }
    });
  })();
  let saving = Promise.resolve();
  const run = async (op: Op) => {
    apply(op);
    journal.push(op);
    const snapshot = JSON.stringify(journal);
    saving = saving.then(() => AsyncStorage.setItem(JOURNAL_KEY, snapshot)).catch(() => {});
    await saving;
  };
  const start = async () => {
    await ready;
    await wait();
  };
  // Photos de la démo : copiées dans les documents de l'app. Le dossier de l'app change d'adresse
  // quand on la réinstalle : on remet l'adresse actuelle à la lecture.
  const LOCAL = /file:\/\/[^"]*?\/Documents\/fifac-photos\//g;
  const local = (r: Row): Row => {
    const json = JSON.stringify(r);
    if (!json.includes('/Documents/fifac-photos/')) return { ...r };
    return JSON.parse(json.replace(LOCAL, () => `${Paths.document.uri.replace(/\/?$/, '/')}fifac-photos/`)) as Row;
  };

  return {
    async list<T>(table: TableName, opts: ListOptions = {}) {
      await start();
      let rows = [...tbl(table)];
      if (opts.eq) {
        const eq = opts.eq;
        rows = rows.filter((r) => Object.entries(eq).every(([k, v]) => r[k] === v));
      }
      if (opts.in) {
        const { column, values } = opts.in;
        rows = rows.filter((r) => values.includes(r[column] as string));
      }
      if (opts.order) {
        const { column, ascending = true } = opts.order;
        rows.sort((a, b) => {
          const x = a[column] as string | number | null;
          const y = b[column] as string | number | null;
          if (x == null && y == null) return 0;
          if (x == null) return 1;
          if (y == null) return -1;
          return (x < y ? -1 : x > y ? 1 : 0) * (ascending ? 1 : -1);
        });
      }
      if (opts.limit) rows = rows.slice(0, opts.limit);
      return rows.map(local) as T[];
    },
    async get<T>(table: TableName, id: string) {
      await start();
      const r = tbl(table).find((x) => x.id === id);
      return (r ? local(r) : null) as T | null;
    },
    async insert(table, row) {
      await start();
      if (table === 'motm_votes') {
        const dup = db.motm_votes.some((v) => v.match_id === row.match_id && v.voter_id === row.voter_id);
        if (dup) throw new FriendlyError('Déjà enregistré.');
      }
      const full: Row = { id: `demo-${n++}`, ...row };
      if (table === 'registrations' || table === 'article_comments' || table === 'comment_reports') {
        full.created_at = new Date().toISOString();
      }
      if (table === 'article_likes' && db.article_likes.some((l) => l.article_id === row.article_id && l.user_id === row.user_id)) {
        throw new FriendlyError('Déjà enregistré.');
      }
      if (table === 'articles' && !full.published_at) full.published_at = new Date().toISOString();
      await run({ k: 'insert', t: table, row: full });
    },
    async update(table, id, patch) {
      await start();
      await run({ k: 'update', t: table, id, patch });
    },
    async remove(table, id) {
      await start();
      await run({ k: 'remove', t: table, id });
    },
    async upsert(table, row) {
      await start();
      await run({ k: 'upsert', t: table, row });
    },
    async sendCode() {
      await wait();
    },
    async verifyCode(email, code) {
      await wait();
      if (code !== DEMO_CODE) throw new FriendlyError(`Mode démo : le code est ${DEMO_CODE}.`);
      await setUser(email.trim().toLowerCase() === DEMO_EMAIL ? 'prof-ali' : `user-${email.trim().toLowerCase()}`);
    },
    async signInWithPassword(email) {
      await wait();
      await setUser(`user-${email.trim().toLowerCase()}`);
    },
    async userId() {
      return loadUser();
    },
    onAuthChange() {
      return () => {};
    },
    async signOut() {
      await setUser(null);
    },
    async isAdmin() {
      return !!(await loadUser()); // en démo, tout compte connecté a accès à l'espace président
    },
    async isStaff() {
      return !!(await loadUser());
    },
    async deleteAccount() {
      await ready;
      const uid = await loadUser();
      if (!uid) return;
      await run({ k: 'deleteAccount', id: uid });
      await setUser(null);
    },
    async rpc(name, args) {
      await start();
      if (name === 'redeem_invite') {
        const u = await loadUser();
        if (!u) throw new FriendlyError("Connecte-toi d'abord.");
        const code = String(args?.code ?? '')
          .trim()
          .toUpperCase();
        if (code !== db.app_settings[0].invite_code.trim().toUpperCase()) throw new FriendlyError("Code d'invitation incorrect.");
        await run({ k: 'member', id: u, at: new Date().toISOString() });
      }
      if (name === 'claim_payment') return; // démo : pas de Président à prévenir
      const now = new Date().toISOString();
      if (name === 'close_card_season') {
        // Démo : même chose que la fonction SQL
        for (const s of db.card_seasons.filter((x) => !x.ended_at))
          await run({ k: 'update', t: 'card_seasons', id: s.id as never, patch: { ended_at: now } });
        const id = Math.max(0, ...db.card_seasons.map((x) => Number(x.id))) + 1;
        await run({ k: 'insert', t: 'card_seasons', row: { id, label: String(args?.new_label ?? ''), started_at: now, ended_at: null } });
      }
      if (name === 'manager_settle_drop') {
        const [league, player, card, ends] = [args?.league, args?.player, args?.card, String(args?.ends)];
        const same = (x: { ends_at: string }) => new Date(x.ends_at).getTime() === new Date(ends).getTime();
        if (db.manager_card_drops.some((d) => d.league_id === league && d.player_id === player && d.card_id === card && same(d))) return;
        let winner: { user_id: string; amount: number } | null = null;
        if (!db.manager_squads.some((s) => s.league_id === league && s.player_id === player && (s.card_id ?? 'base') === card)) {
          const bids = db.manager_card_bids
            .filter((x) => x.league_id === league && x.player_id === player && x.card_id === card && same(x))
            .sort((a, b) => b.amount - a.amount || a.created_at.localeCompare(b.created_at));
          for (const bd of bids) {
            const mine = db.manager_squads.filter((s) => s.league_id === league && s.user_id === bd.user_id);
            const old = mine.find((s) => s.player_id === player);
            if (!old && mine.length >= 8) continue;
            if (old) await run({ k: 'remove', t: 'manager_squads', id: old.id });
            await run({
              k: 'insert',
              t: 'manager_squads',
              row: { id: `demo-${n++}`, league_id: league, user_id: bd.user_id, player_id: player, price: bd.amount, card_id: card },
            });
            await run({
              k: 'insert',
              t: 'manager_tx',
              row: {
                id: `demo-${n++}`,
                league_id: league,
                user_id: bd.user_id,
                amount: -bd.amount,
                reason: 'Enchère gagnée',
                created_at: now,
              },
            });
            winner = bd;
            break;
          }
        }
        await run({
          k: 'insert',
          t: 'manager_card_drops',
          row: {
            id: `demo-${n++}`,
            league_id: league,
            player_id: player,
            card_id: card,
            ends_at: ends,
            winner: winner?.user_id ?? null,
            amount: winner?.amount ?? null,
            settled_at: now,
          },
        });
      }
      if (name === 'manager_record_journee') {
        const [league, five] = [args?.league, args?.five];
        if (db.manager_journees.some((j) => j.league_id === league && j.five_id === five)) return;
        await run({ k: 'insert', t: 'manager_journees', row: { id: `demo-${n++}`, league_id: league, five_id: five, recorded_at: now } });
        for (const r of (args?.results ?? []) as { user: string; coins: number }[])
          if (r.coins > 0)
            await run({
              k: 'insert',
              t: 'manager_tx',
              row: { id: `demo-${n++}`, league_id: league, user_id: r.user, amount: r.coins, reason: 'Duel', created_at: now },
            });
      }
      if (name === 'manager_buy_listing') {
        const me = await loadUser();
        const l = db.manager_listings.find((x) => x.id === args?.listing);
        if (!l) throw new FriendlyError("Cette carte n'est plus en vente.");
        if (l.seller === me) throw new FriendlyError("C'est ta propre carte.");
        const sq = db.manager_squads.find((s) => s.id === l.squad_id)!;
        if (db.manager_squads.some((s) => s.league_id === l.league_id && s.user_id === me && s.player_id === sq.player_id))
          throw new FriendlyError('Tu as déjà ce joueur dans ton équipe.');
        await run({ k: 'remove', t: 'manager_listings', id: l.id });
        await run({ k: 'update', t: 'manager_squads', id: sq.id, patch: { user_id: me, price: l.price } });
        await run({
          k: 'insert',
          t: 'manager_tx',
          row: { id: `demo-${n++}`, league_id: l.league_id, user_id: me, amount: -l.price, reason: 'Achat', created_at: now },
        });
        await run({
          k: 'insert',
          t: 'manager_tx',
          row: { id: `demo-${n++}`, league_id: l.league_id, user_id: l.seller, amount: l.price, reason: 'Vente', created_at: now },
        });
      }
      if (name === 'manager_bank_sell') {
        const me = await loadUser();
        const sq = db.manager_squads.find((s) => s.id === args?.squad && s.user_id === me);
        if (!sq) throw new FriendlyError("Cette carte n'est pas dans ton équipe.");
        await run({ k: 'remove', t: 'manager_squads', id: sq.id });
        const refund = Math.floor(sq.price / 2);
        if (refund > 0)
          await run({
            k: 'insert',
            t: 'manager_tx',
            row: { id: `demo-${n++}`, league_id: sq.league_id, user_id: me, amount: refund, reason: 'Banque', created_at: now },
          });
      }
      if (name === 'respond_callup') {
        // Démo : même règle que le serveur (une seule réponse)
        const row = db.callup_players.find((p) => p.id === args?.player);
        if (!row) throw new FriendlyError('Convocation introuvable.');
        if (row.response) throw new FriendlyError('Tu as déjà répondu : ta réponse est définitive.');
        await run({
          k: 'update',
          t: 'callup_players',
          id: row.id,
          patch: { response: args?.answer, responded_at: new Date().toISOString() },
        });
        if (args?.answer === 'non' && args?.reason)
          await run({ k: 'insert', t: 'callup_reasons', row: { id: row.id, reason: String(args.reason) } });
      }
    },
    async rpcValue<T>(name: string, args?: Row) {
      await this.rpc(name, args);
      return null as T | null;
    },
    async rpcRows<T>(name: string, args?: Row) {
      await start();
      if (name === 'registered_names') {
        // Même chose que la fonction SQL : les noms des inscrits, sans téléphone ni paiement
        return db.registrations
          .filter((r) => r.tournament_id === args?.tid)
          .sort((a, b) => a.created_at.localeCompare(b.created_at))
          .map((r) => ({ full_name: r.full_name, position: r.position })) as T[];
      }
      if (name === 'registration_spots') {
        const me = await loadUser();
        const byT = new Map<string, DemoDb['registrations']>();
        [...db.registrations]
          .sort((a, b) => a.created_at.localeCompare(b.created_at))
          .forEach((r) => byT.set(r.tournament_id, [...(byT.get(r.tournament_id) ?? []), r]));
        return [...byT].map(([tid, rs]) => {
          const i = me ? rs.findIndex((r) => r.user_id === me) : -1;
          return { tournament_id: tid, total: rs.length, my_rank: i >= 0 ? i + 1 : null };
        }) as T[];
      }
      if (name === 'admin_ids') return db.admins.map((a) => a.id) as T[];
      if (name !== 'season_bonus') return [] as T[];
      // Même calcul que la fonction SQL season_bonus : un total par joueur, sans le détail.
      const BP = BALLON_DOR_POINTS;
      const MP = MAIN_DOR_POINTS;
      const tot = new Map<string, { player_id: string; ballon: number; glove: number }>();
      const row = (id: string) => tot.get(id) ?? (tot.set(id, { player_id: id, ballon: 0, glove: 0 }), tot.get(id)!);
      db.player_stats.forEach((st) => {
        const r = row(st.player_id);
        r.ballon += st.defender_motm * BP.defenderMotm + st.keeper_motm * BP.keeperMotm + st.keeper_clean_sheets * BP.keeperCleanSheet;
        r.glove += st.keeper_motm * MP.keeperMotm + st.keeper_clean_sheets * MP.keeperCleanSheet;
      });
      db.match_private.forEach((mp) => {
        if (mp.defender_id) row(mp.defender_id).ballon += BP.defenderMotm;
        if (mp.keeper_id) {
          row(mp.keeper_id).ballon += BP.keeperMotm;
          row(mp.keeper_id).glove += MP.keeperMotm;
        }
      });
      // Clean sheets des gardiens, calculées depuis les scores (tournois sans stats importées)
      const imported = new Set(db.player_stats.map((st) => st.tournament_id));
      db.matches
        .filter((m) => m.status === 'termine' && !imported.has(m.tournament_id))
        .forEach((m) => {
          [
            [m.home_team_id, m.away_score],
            [m.away_team_id, m.home_score],
          ].forEach(([team, against]) => {
            if (against !== 0) return;
            db.players
              .filter((p) => p.team_id === team && p.position === 'Gardien')
              .forEach((p) => {
                row(p.id).ballon += BP.keeperCleanSheet;
                row(p.id).glove += MP.keeperCleanSheet;
              });
          });
        });
      return [...tot.values()] as T[];
    },
    async upload(bucket, rawPath, rawUri, rawType) {
      await wait();
      if (Platform.OS === 'web') return rawUri;
      const { path, uri, busy } = await prepareUpload(bucket, rawPath, rawUri, rawType);
      try {
        const dir = new Directory(Paths.document, 'fifac-photos');
        dir.create({ idempotent: true, intermediates: true });
        const dest = new File(dir, path.replace(/[^\w.-]/g, '_'));
        await new File(uri).copy(dest);
        return dest.uri;
      } finally {
        if (busy) setBusy(null);
      }
    },
  };
}

const raw: Backend = DEMO_MODE ? demoBackend() : supabaseBackend();

/** Chaque écriture rafraîchit les caches (cartes, photos) : une note changée se voit partout tout de suite. */
const WRITES = new Set(['insert', 'update', 'upsert', 'remove', 'rpc']);
export const backend: Backend = new Proxy(raw, {
  get(target, prop, receiver) {
    const value = Reflect.get(target, prop, receiver);
    if (typeof value !== 'function' || !WRITES.has(String(prop))) return value;
    return async (...args: unknown[]) => {
      try {
        return await (value as (...a: unknown[]) => Promise<unknown>).apply(target, args);
      } finally {
        bumpData();
      }
    };
  },
});

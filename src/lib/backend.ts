import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

import { DEMO_MODE, SUPABASE_ANON_KEY, SUPABASE_URL } from '@/config';
import { createDemoDb, type DemoDb } from './demo-data';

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
  | 'weekly_teams';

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
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  isAdmin(): Promise<boolean>;
}

export class FriendlyError extends Error {}

/* ------------------------------------------------------------------ */
/* Supabase                                                           */
/* ------------------------------------------------------------------ */

function supabaseBackend(): Backend {
  const sb: SupabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      storage: Platform.OS === 'web' ? undefined : AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  });

  const fail = (error: { message: string; code?: string } | null) => {
    if (!error) return;
    if (error.code === '23505') throw new FriendlyError('Déjà enregistré.');
    throw new FriendlyError(error.message);
  };

  return {
    async list<T>(table: TableName, opts: ListOptions = {}) {
      let q = sb.from(table).select(opts.columns ?? '*');
      if (opts.eq) for (const [k, v] of Object.entries(opts.eq)) q = q.eq(k, v as string);
      if (opts.in) q = q.in(opts.in.column, opts.in.values);
      if (opts.order) q = q.order(opts.order.column, { ascending: opts.order.ascending ?? true, nullsFirst: false });
      if (opts.limit) q = q.limit(opts.limit);
      const { data, error } = await q;
      fail(error);
      return (data ?? []) as T[];
    },
    async get<T>(table: TableName, id: string) {
      const { data, error } = await sb.from(table).select('*').eq('id', id).maybeSingle();
      fail(error);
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
    async signIn(email, password) {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw new FriendlyError('Email ou mot de passe incorrect.');
    },
    async signOut() {
      await sb.auth.signOut();
    },
    async isAdmin() {
      const { data } = await sb.auth.getSession();
      const uid = data.session?.user.id;
      if (!uid) return false;
      const { data: row } = await sb.from('admins').select('user_id').eq('user_id', uid).maybeSingle();
      return !!row;
    },
  };
}

/* ------------------------------------------------------------------ */
/* Démo (en mémoire)                                                  */
/* ------------------------------------------------------------------ */

export const DEMO_ADMIN_PASSWORD = 'fifac';

function demoBackend(): Backend {
  const db: DemoDb = createDemoDb();
  let admin = false;
  let n = 1000;
  const wait = () => new Promise((r) => setTimeout(r, 120));
  const tbl = (t: TableName) => db[t] as unknown as Row[];

  return {
    async list<T>(table: TableName, opts: ListOptions = {}) {
      await wait();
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
          if (x == null) return 1;
          if (y == null) return -1;
          return (x < y ? -1 : x > y ? 1 : 0) * (ascending ? 1 : -1);
        });
      }
      if (opts.limit) rows = rows.slice(0, opts.limit);
      return rows.map((r) => ({ ...r })) as T[];
    },
    async get<T>(table: TableName, id: string) {
      await wait();
      const r = tbl(table).find((x) => x.id === id);
      return (r ? { ...r } : null) as T | null;
    },
    async insert(table, row) {
      await wait();
      if (table === 'motm_votes') {
        const dup = db.motm_votes.some((v) => v.match_id === row.match_id && v.device_id === row.device_id);
        if (dup) throw new FriendlyError('Déjà enregistré.');
      }
      const full: Row = { id: `demo-${n++}`, ...row };
      if (table === 'registrations') full.created_at = new Date().toISOString();
      if (table === 'articles' && !full.published_at) full.published_at = new Date().toISOString();
      tbl(table).push(full);
    },
    async update(table, id, patch) {
      await wait();
      const r = tbl(table).find((x) => x.id === id);
      if (r) Object.assign(r, patch);
    },
    async remove(table, id) {
      await wait();
      const rows = tbl(table);
      const i = rows.findIndex((x) => x.id === id);
      if (i >= 0) rows.splice(i, 1);
    },
    async signIn(_email, password) {
      await wait();
      if (password !== DEMO_ADMIN_PASSWORD) {
        throw new FriendlyError(`Mode démo : le mot de passe est « ${DEMO_ADMIN_PASSWORD} ».`);
      }
      admin = true;
    },
    async signOut() {
      admin = false;
    },
    async isAdmin() {
      return admin;
    },
  };
}

export const backend: Backend = DEMO_MODE ? demoBackend() : supabaseBackend();

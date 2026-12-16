import type { Match } from './types';

/** Durées proposées pour un match (minutes). */
export const DURATIONS = [8, 10, 12, 15, 20];
export const DEFAULT_DURATION = 10;

export const durationOf = (m: Match) => (m.duration_min && m.duration_min > 0 ? m.duration_min : DEFAULT_DURATION);

/** Temps joué (ms), pauses déduites. */
export function elapsedMs(m: Match, now = Date.now()) {
  const base = m.clock_elapsed_ms ?? 0;
  return base + (m.clock_started_at ? Math.max(0, now - new Date(m.clock_started_at).getTime()) : 0);
}

/** 8v8 : deux mi-temps de 45 minutes. */
export const HALF_MIN = 45;
export const isHalves = (m: Match) => m.half === 1 || m.half === 2;
/** Mi-temps en cours : chrono arrêté au bout de la 1re période, la 2e pas encore lancée. */
export const atHalfTime = (m: Match) => m.half === 2 && !m.clock_started_at && (m.clock_elapsed_ms ?? 0) === HALF_MIN * 60_000;

/** Temps restant (ms), négatif une fois le temps écoulé. En deux mi-temps : restant de la période en cours. */
export const remainingMs = (m: Match, now = Date.now()) =>
  (isHalves(m) ? (m.half === 1 ? HALF_MIN : 2 * HALF_MIN) : durationOf(m)) * 60_000 - elapsedMs(m, now);

/** « 7:42 » */
export function fmtClock(ms: number) {
  const t = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
}

/** Minute du match en cours (1re minute = 1), pour les buts et cartons. */
export const minuteOf = (m: Match, now = Date.now()) => Math.max(1, Math.ceil(elapsedMs(m, now) / 60_000));

export const clockRunning = (m: Match) => !!m.clock_started_at;

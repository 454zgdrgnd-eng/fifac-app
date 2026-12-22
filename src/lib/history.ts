import { getTournaments } from './api';
import { backend } from './backend';
import type { Five, FivePayment, FiveSignup, Player, Registration, Team } from './types';

/**
 * Historique : tous les fives et toutes les compétitions créés depuis le début de l'appli.
 * Le président archive à la main quand tout est réglé ; rien n'est effacé de l'historique.
 */
export type HistoryItem = {
  key: string;
  kind: 'five' | 'tournoi';
  id: string;
  label: string;
  date: string | null;
  year: number | null;
  /** Joueurs (inscrits dans la liste, ou joueurs des équipes pour les compétitions sans inscriptions). */
  players: number;
  /** Five d'entraînement (ne compte pas pour la saison). */
  training?: boolean;
  /** Payés / à payer (seulement si c'est payant et qu'il y a des inscriptions). */
  paid: number | null;
  due: number | null;
  archived: boolean;
  past: boolean;
};

export const setArchived = (kind: 'five' | 'tournoi', id: string, archived: boolean) =>
  backend.update(kind === 'five' ? 'fives' : 'tournaments', id, { archived_at: archived ? new Date().toISOString() : null });

export async function getHistory(): Promise<HistoryItem[]> {
  const [fives, signups, payments, tournaments, regs, teams, players] = await Promise.all([
    backend.list<Five>('fives').catch(() => [] as Five[]),
    backend.list<FiveSignup>('five_signups').catch(() => [] as FiveSignup[]),
    backend.list<FivePayment>('five_payments').catch(() => [] as FivePayment[]),
    getTournaments().catch(() => []),
    backend.list<Registration>('registrations').catch(() => [] as Registration[]),
    backend.list<Team>('teams', { columns: 'id,tournament_id' }).catch(() => [] as Team[]),
    backend.list<Player>('players', { columns: 'id,team_id' }).catch(() => [] as Player[]),
  ]);
  const now = Date.now();
  const byDate = <X extends { created_at: string }>(a: X, b: X) => a.created_at.localeCompare(b.created_at);
  const yearOf = (d: string | null) => (d ? new Date(d).getFullYear() : null);

  const items: HistoryItem[] = [
    ...fives.map((f) => {
      const list = signups
        .filter((x) => x.five_id === f.id)
        .sort(byDate)
        .slice(0, f.capacity);
      const paid = list.filter((x) => payments.some((p) => p.id === x.id && p.paid)).length;
      return {
        key: `f:${f.id}`,
        kind: 'five' as const,
        id: f.id,
        label: `${f.kind === 'entrainement' ? 'Entraînement' : 'Five officiel'} du ${new Date(f.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}`,
        training: f.kind === 'entrainement',
        date: f.date,
        year: yearOf(f.date),
        players: list.length,
        paid: f.price && list.length ? paid : null,
        due: f.price && list.length ? list.length : null,
        archived: !!f.archived_at,
        past: new Date(f.date).getTime() < now,
      };
    }),
    ...tournaments
      .filter((t) => !t.test)
      .map((t) => {
        const r = regs
          .filter((x) => x.tournament_id === t.id)
          .sort(byDate)
          .slice(0, t.capacity ?? undefined);
        const teamIds = new Set(teams.filter((x) => x.tournament_id === t.id).map((x) => x.id));
        const inTeams = players.filter((p) => teamIds.has(p.team_id)).length;
        return {
          key: `t:${t.id}`,
          kind: 'tournoi' as const,
          id: t.id,
          label: [t.name, t.edition].filter(Boolean).join(' · '),
          date: t.date,
          year: yearOf(t.date),
          players: Math.max(r.length, inTeams),
          paid: t.price && r.length ? r.filter((x) => x.paid).length : null,
          due: t.price && r.length ? r.length : null,
          archived: !!t.archived_at,
          past: t.status === 'termine' || (!!t.date && new Date(t.date).getTime() < now - 86400_000),
        };
      }),
  ];
  return items.sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
}

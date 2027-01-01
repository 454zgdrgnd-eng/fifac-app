-- =====================================================================
--  FIFAC · mise à jour du 1er janvier 2027 : arbitres des fives officiels
--  · Le Président désigne des arbitres pour un five officiel (FIFAC League)
--  · Ces arbitres tiennent la soirée de ce five : équipes, matchs, buts, clôture
--  · L'arbitre désigné reçoit une notification
--  À coller dans Supabase → SQL Editor → Run. Sans risque si lancé deux fois.
-- =====================================================================

create table if not exists public.five_referees (
  id uuid primary key default gen_random_uuid(),
  five_id uuid not null references public.fives(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (five_id, profile_id)
);
alter table public.five_referees enable row level security;
drop policy if exists "membres lisent" on public.five_referees;
create policy "membres lisent" on public.five_referees for select using (public.is_member() or public.is_admin());
drop policy if exists "président gère" on public.five_referees;
create policy "président gère" on public.five_referees for all using (public.is_admin()) with check (public.is_admin());

-- Suis-je arbitre de ce five ?
create or replace function public.is_five_referee(f uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.five_referees where five_id = f and profile_id = auth.uid());
$$;

-- L'arbitre du five tient la soirée de FIFAC League de ce five (et seulement celui-là)
drop policy if exists "arbitre du five gère" on public.five_leagues;
create policy "arbitre du five gère" on public.five_leagues for all
  using (public.is_five_referee(id)) with check (public.is_five_referee(id));
drop policy if exists "arbitre du five gère" on public.five_league_matches;
create policy "arbitre du five gère" on public.five_league_matches for all
  using (public.is_five_referee(five_id)) with check (public.is_five_referee(five_id));
drop policy if exists "arbitre du five gère" on public.five_league_goals;
create policy "arbitre du five gère" on public.five_league_goals for all
  using (public.is_five_referee(five_id)) with check (public.is_five_referee(five_id));

-- Notification à l'arbitre désigné
create or replace function public.trg_five_referee() returns trigger
language plpgsql security definer set search_path = public as $$
declare d timestamptz;
begin
  select date into d from public.fives where id = new.five_id;
  perform public.send_push_to(array[new.profile_id], '🦺 LE SIFFLET EST À TOI',
    'Tu arbitres le five du ' || to_char(d at time zone 'Europe/Paris', 'DD/MM') || '. La feuille de la FIFAC League t''attend dans l''appli.',
    jsonb_build_object('url', '/ligue/' || new.five_id));
  return new;
end $$;
drop trigger if exists five_referee_named on public.five_referees;
create trigger five_referee_named after insert on public.five_referees for each row execute function public.trg_five_referee();

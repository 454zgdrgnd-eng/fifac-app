-- =====================================================================
--  16 - FIFAC League : seul le Président fait les équipes et lance la soirée
--  Les arbitres du five (et les admins) arbitrent ensuite les matchs : lancer, buts, terminer,
--  et clôturer la soirée à la fin. À coller dans Supabase → SQL Editor → Run. Peut être relancé.
-- =====================================================================

-- La soirée (équipes, réglages, lancement) : le Président
drop policy if exists "staff gère" on public.five_leagues;
drop policy if exists "arbitre du five gère" on public.five_leagues;
drop policy if exists "président gère" on public.five_leagues;
create policy "président gère" on public.five_leagues for all using (public.is_admin()) with check (public.is_admin());
-- Arbitres et admins : seulement clôturer une soirée lancée (vérifié juste en dessous)
drop policy if exists "arbitres clôturent" on public.five_leagues;
create policy "arbitres clôturent" on public.five_leagues for update
  using (public.is_staff() or public.is_five_referee(id)) with check (public.is_staff() or public.is_five_referee(id));

create or replace function public.guard_five_league() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- Le Président, ou Supabase lui-même (SQL Editor, tâches automatiques)
  if auth.uid() is null or public.is_admin() then return new; end if;
  if new.teams is distinct from old.teams
     or new.fields is distinct from old.fields
     or new.minutes is distinct from old.minutes
     or new.cycles is distinct from old.cycles
     or new.started_at is distinct from old.started_at
     or not (old.status = 'direct' and new.status = 'fini') then
    raise exception 'Seul le Président fait les équipes et lance la soirée.';
  end if;
  return new;
end $$;
drop trigger if exists guard_five_league on public.five_leagues;
create trigger guard_five_league before update on public.five_leagues
  for each row execute function public.guard_five_league();

-- Le programme des matchs : créé par le Président ; arbitres et admins font vivre les matchs
drop policy if exists "staff gère" on public.five_league_matches;
drop policy if exists "arbitre du five gère" on public.five_league_matches;
drop policy if exists "président gère" on public.five_league_matches;
create policy "président gère" on public.five_league_matches for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "arbitres tiennent" on public.five_league_matches;
create policy "arbitres tiennent" on public.five_league_matches for update
  using (public.is_staff() or public.is_five_referee(five_id)) with check (public.is_staff() or public.is_five_referee(five_id));

-- Les arbitres n'agissent que pendant la soirée
create or replace function public.five_league_must_be_live(f uuid) returns void
language plpgsql stable security definer set search_path = public as $$
declare st text := (select status from public.five_leagues where id = f);
begin
  if st = 'fini' then raise exception 'La soirée est terminée.'; end if;
  if st is distinct from 'direct' then raise exception 'Le Président n''a pas encore lancé la soirée.'; end if;
end $$;
revoke all on function public.five_league_must_be_live(uuid) from public, anon, authenticated;

create or replace function public.guard_five_league_match() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- Le Président, ou Supabase lui-même (SQL Editor, tâches automatiques)
  if auth.uid() is null or public.is_admin() then return new; end if;
  if new.five_id is distinct from old.five_id or new.n is distinct from old.n or new.slot is distinct from old.slot
     or new.field is distinct from old.field or new.home is distinct from old.home or new.away is distinct from old.away then
    raise exception 'Seul le Président change le programme de la soirée.';
  end if;
  perform public.five_league_must_be_live(new.five_id);
  return new;
end $$;
drop trigger if exists guard_five_league_match on public.five_league_matches;
create trigger guard_five_league_match before update on public.five_league_matches
  for each row execute function public.guard_five_league_match();

-- Les buts : arbitres du five et admins (inchangé), seulement pendant la soirée
create or replace function public.guard_five_league_goal() returns trigger
language plpgsql security definer set search_path = public as $$
declare f uuid := coalesce(new.five_id, old.five_id);
begin
  if auth.uid() is null or public.is_admin() then return coalesce(new, old); end if;
  perform public.five_league_must_be_live(f);
  return coalesce(new, old);
end $$;
drop trigger if exists guard_five_league_goal on public.five_league_goals;
create trigger guard_five_league_goal before insert or update or delete on public.five_league_goals
  for each row execute function public.guard_five_league_goal();

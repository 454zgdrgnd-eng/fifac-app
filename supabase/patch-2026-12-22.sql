-- =====================================================================
--  Mise à jour : fives officiels / entraînement, rappels du five,
--  version minimale de l'appli.
--  À coller une fois dans Supabase → SQL Editor → Run.
-- =====================================================================

-- 1. Fives officiels (notés, comptent pour la saison) ou d'entraînement
alter table public.fives add column if not exists kind text not null default 'officiel'
  check (kind in ('officiel', 'entrainement'));
-- La saison officielle commence le 3 janvier 2027 : les fives d'avant passent en entraînement
do $$ begin
  if not exists (select 1 from public.fives where kind = 'entrainement') then
    update public.fives set kind = case
      when (date at time zone 'Europe/Paris')::date = date '2027-01-03' then 'officiel'
      else 'entrainement' end;
  end if;
end $$;

-- FIFAC Manager : seuls les fives officiels font une journée
create or replace function public.manager_record_journee(league uuid, five uuid, results jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare l public.manager_leagues; r record; wins int := 0; losses int := 0; draws int := 0; byes int := 0; members int;
begin
  select * into l from public.manager_leagues where id = league;
  if not found or l.status = 'mercato' or l.started_at is null then raise exception 'Ligue pas encore lancée.'; end if;
  if not public.is_league_member(league) then raise exception 'Tu ne fais pas partie de cette ligue.'; end if;
  if exists (select 1 from public.manager_journees where league_id = league and five_id = five) then return; end if;
  if not exists (select 1 from public.fives f where f.id = five and f.date >= l.started_at and f.kind = 'officiel')
     or not exists (select 1 from public.five_ratings where five_id = five) then
    raise exception 'Ce five ne compte pas pour la ligue.';
  end if;
  select count(*) into members from public.manager_members where league_id = league;
  if jsonb_typeof(results) <> 'array' or jsonb_array_length(results) <> members then raise exception 'Résultats incomplets.'; end if;
  for r in select (e->>'user')::uuid as u, (e->>'coins')::int as c from jsonb_array_elements(results) e loop
    if not exists (select 1 from public.manager_members where league_id = league and user_id = r.u) then raise exception 'Coach inconnu.'; end if;
    if r.c = 100 then wins := wins + 1;
    elsif r.c = 15 then losses := losses + 1;
    elsif r.c = 40 then draws := draws + 1;
    elsif r.c = 0 then byes := byes + 1;
    else raise exception 'Gain impossible.'; end if;
  end loop;
  if wins <> losses or draws % 2 <> 0 or byes > 1
     or (select count(distinct e->>'user') from jsonb_array_elements(results) e) <> members then
    raise exception 'Résultats incohérents.';
  end if;
  insert into public.manager_journees (league_id, five_id) values (league, five);
  insert into public.manager_tx (league_id, user_id, amount, reason)
  select league, (e->>'user')::uuid, (e->>'coins')::int, 'Duel'
  from jsonb_array_elements(results) e where (e->>'coins')::int > 0;
end $$;

-- 2. Rappels du five officiel : la veille et 2 h avant, aux inscrits dans la liste (pas la liste d'attente)
alter table public.fives add column if not exists reminded_eve_at timestamptz;
alter table public.fives add column if not exists reminded_soon_at timestamptz;

create or replace function public.send_five_reminders() returns int
language plpgsql security definer set search_path = public as $$
declare f public.fives; who uuid[]; sent int := 0; heure text;
begin
  for f in
    select * from public.fives
    where kind = 'officiel' and status = 'ouvert' and archived_at is null and date > now()
      and ((reminded_eve_at is null and date <= now() + interval '24 hours' and date > now() + interval '2 hours 15 minutes')
        or (reminded_soon_at is null and date <= now() + interval '2 hours'))
  loop
    select array_agg(user_id) into who from (
      select user_id from public.five_signups where five_id = f.id order by created_at limit f.capacity
    ) s where user_id is not null;
    heure := to_char(f.date at time zone 'Europe/Paris', 'HH24"h"MI');
    if f.reminded_eve_at is null and f.date > now() + interval '2 hours 15 minutes' then
      if who is not null then
        perform public.send_push_to(who, '⚽ Five officiel demain à ' || heure,
          coalesce(f.location || ' · ', '') || 'Tu es dans la liste ✅', jsonb_build_object('url', '/five/' || f.id));
      end if;
      update public.fives set reminded_eve_at = now() where id = f.id;
    else
      if who is not null then
        perform public.send_push_to(who, '⏰ Five dans 2 h (' || heure || ')',
          coalesce(f.location || ' · ', '') || 'Prépare tes affaires 💪', jsonb_build_object('url', '/five/' || f.id));
      end if;
      update public.fives set reminded_soon_at = now(), reminded_eve_at = coalesce(reminded_eve_at, now()) where id = f.id;
    end if;
    sent := sent + 1;
  end loop;
  return sent;
end $$;
revoke all on function public.send_five_reminders() from public, anon, authenticated;

-- Vérification automatique toutes les 15 minutes (extension pg_cron de Supabase)
do $$
begin
  create extension if not exists pg_cron;
  if exists (select 1 from cron.job where jobname = 'fifac-rappels-five') then
    perform cron.unschedule('fifac-rappels-five');
  end if;
  perform cron.schedule('fifac-rappels-five', '*/15 * * * *', 'select public.send_five_reminders()');
exception when others then
  raise notice 'pg_cron indisponible : active-le dans Database → Extensions, puis relance ce fichier. (%)', sqlerrm;
end $$;

-- 3. Version minimale de l'appli : les anciens builds demandent de mettre à jour
insert into public.data_versions (id, v) values ('min_app', 20261222)
on conflict (id) do update set v = greatest(public.data_versions.v, excluded.v), updated_at = now();

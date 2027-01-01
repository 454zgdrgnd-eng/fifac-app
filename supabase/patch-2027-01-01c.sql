-- =====================================================================
--  15 - Équipes des fives : notification quand le Président publie les équipes
--  Chaque joueur reçoit son équipe (« Ton équipe : Rouges »), une seule fois par five.
--  À coller dans Supabase → SQL Editor → Run. Peut être relancé sans risque.
-- =====================================================================

alter table public.five_leagues add column if not exists teams_notified_at timestamptz;

-- Les fives déjà passés ne renvoient rien
update public.five_leagues l
   set teams_notified_at = coalesce(l.teams_notified_at, now())
  from public.fives f
 where f.id = l.id and f.date < now() - interval '6 hours' and l.teams_notified_at is null;

create or replace function public.trg_five_teams() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  d timestamptz;
  t jsonb;
  who uuid[];
begin
  if new.teams_notified_at is not null then return new; end if;
  select date into d from public.fives where id = new.id;
  if d is null or d < now() - interval '6 hours' then return new; end if;
  -- Rien à annoncer tant qu'aucune équipe n'a de joueur
  if not exists (
    select 1 from jsonb_array_elements(coalesce(new.teams, '[]'::jsonb)) x
     where jsonb_array_length(coalesce(x -> 'players', '[]'::jsonb)) > 0
  ) then
    return new;
  end if;
  for t in select * from jsonb_array_elements(new.teams) loop
    select array_agg(distinct (p ->> 'u')::uuid) into who
      from jsonb_array_elements(coalesce(t -> 'players', '[]'::jsonb)) p
     where p ->> 'u' ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
    if who is not null then
      perform public.send_push_to(
        who,
        '⚽ LES ÉQUIPES SONT FAITES',
        'Five de ' || lower(public.fr_day_hour(d)) || ' · Ton équipe : ' || coalesce(nullif(trim(t ->> 'name'), ''), 'à découvrir') || ' 👀',
        jsonb_build_object('url', '/ligue/' || new.id)
      );
    end if;
  end loop;
  new.teams_notified_at := now();
  return new;
end $$;
revoke all on function public.trg_five_teams() from public, anon, authenticated;

drop trigger if exists five_teams_notify on public.five_leagues;
create trigger five_teams_notify before insert or update on public.five_leagues
  for each row execute function public.trg_five_teams();

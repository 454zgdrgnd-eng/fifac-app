-- =====================================================================
--  FIFAC · mise à jour du 23 décembre 2026 (2) : notifications de la Ligue FIFAC
--  · « Lancer la soirée » : chaque joueur reçoit son équipe
--  · « Clôturer la soirée » : l'équipe gagnante reçoit « Ton équipe a gagné le five »
--  À coller dans Supabase → SQL Editor → Run (une seule fois), APRÈS « 8 - mise a jour ligue fifac ».
-- =====================================================================

alter table public.five_leagues add column if not exists notified_start boolean not null default false;
alter table public.five_leagues add column if not exists notified_end boolean not null default false;

create or replace function public.five_league_emoji(team text) returns text
language sql immutable as $$
  select case team when 'Jaunes' then '🟡' when 'Bleus' then '🔵' when 'Rouges' then '🔴' when 'Verts' then '🟢' else '⚽' end
$$;

create or replace function public.five_leagues_notify() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  t jsonb;
  i int;
  users uuid[];
  win int;
begin
  -- Retour aux équipes : on pourra renvoyer les notifs au prochain lancement
  if new.status = 'equipes' then
    new.notified_start := false;
    new.notified_end := false;
    return new;
  end if;

  -- Lancement : chacun reçoit son équipe
  if new.status = 'direct' and not new.notified_start then
    new.notified_start := true;
    for i in 0 .. coalesce(jsonb_array_length(new.teams), 0) - 1 loop
      t := new.teams -> i;
      select array_agg((p ->> 'u')::uuid) into users
        from jsonb_array_elements(t -> 'players') p
        where coalesce(p ->> 'u', '') <> '';
      if users is not null then
        begin
          perform public.send_push_to(
            users,
            '⚽ C''est parti !',
            'Ligue FIFAC : tu joues chez les ' || (t ->> 'name') || ' ' || public.five_league_emoji(t ->> 'name') || '. Suis les scores en direct.',
            jsonb_build_object('url', '/ligue/' || new.id)
          );
        exception when others then
          raise notice 'notif Ligue non envoyée : %', sqlerrm;
        end;
      end if;
    end loop;
  end if;

  -- Fin du five : l'équipe gagnante
  if new.status = 'fini' and not new.notified_end then
    new.notified_end := true;
    with sc as (
      select m.home, m.away,
        (select count(*) from public.five_league_goals g where g.match_id = m.id and g.team = m.home) as hg,
        (select count(*) from public.five_league_goals g where g.match_id = m.id and g.team = m.away) as ag
      from public.five_league_matches m
      where m.five_id = new.id and m.status = 'fini'
    ), r as (
      select home as team, hg as f, ag as a from sc
      union all
      select away, ag, hg from sc
    )
    select team into win from r
      group by team
      order by sum(case when f > a then 3 when f = a then 1 else 0 end) desc, sum(f - a) desc, sum(f) desc, team asc
      limit 1;
    if win is not null then
      t := new.teams -> win;
      select array_agg((p ->> 'u')::uuid) into users
        from jsonb_array_elements(t -> 'players') p
        where coalesce(p ->> 'u', '') <> '';
      if users is not null then
        begin
          perform public.send_push_to(
            users,
            '🏆 Ton équipe a gagné le five !',
            'Les ' || (t ->> 'name') || ' ' || public.five_league_emoji(t ->> 'name') || ' finissent 1ers de la Ligue FIFAC. Bien joué la légende 🔥',
            jsonb_build_object('url', '/ligue/' || new.id)
          );
        exception when others then
          raise notice 'notif Ligue non envoyée : %', sqlerrm;
        end;
      end if;
    end if;
  end if;
  return new;
end $$;

drop trigger if exists five_leagues_notify on public.five_leagues;
create trigger five_leagues_notify before insert or update of status on public.five_leagues
  for each row execute function public.five_leagues_notify();

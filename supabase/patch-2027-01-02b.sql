-- =====================================================================
--  18 - Compétitions par journées (Ligue des champions) + tableau final
--  · Une seule poule : à chaque journée (ajoutée par le Président avec sa date), chaque équipe
--    affronte toutes les autres. Le classement s'additionne de journée en journée.
--  · Quand le Président passe au tableau final : demies 1er–4e et 2e–3e, puis la finale se crée toute seule.
--  À lancer APRÈS le 17. À coller dans Supabase → SQL Editor → Run. Peut être relancé sans risque.
-- =====================================================================

alter table public.tournaments add column if not exists format text;          -- null : poules (tirage) ; 'journees' : une poule, plusieurs journées
alter table public.tournaments add column if not exists final_at timestamptz;  -- tableau final lancé (journées)
do $$ begin
  alter table public.tournaments add constraint tournaments_format_check check (format is null or format in ('poules', 'journees'));
exception when duplicate_object then null; end $$;

-- Classement sur toutes les journées : points (3/1/0), différence de buts, buts marqués, puis nom
create or replace function public.league_ranking(tid uuid) returns uuid[]
language sql stable security definer set search_path = public as $$
  with s as (
    select t.id, t.name,
      coalesce(sum(case when (m.home_team_id = t.id and m.home_score > m.away_score) or (m.away_team_id = t.id and m.away_score > m.home_score) then 3
                        when m.home_score = m.away_score then 1 else 0 end), 0) as pts,
      coalesce(sum(case when m.home_team_id = t.id then m.home_score - m.away_score else m.away_score - m.home_score end), 0) as diff,
      coalesce(sum(case when m.home_team_id = t.id then m.home_score else m.away_score end), 0) as gf
    from public.teams t
    left join public.matches m on m.tournament_id = tid and m.stage like 'Journée %' and m.status = 'termine'
      and (m.home_team_id = t.id or m.away_team_id = t.id)
    where t.tournament_id = tid
    group by t.id, t.name
  )
  select coalesce(array_agg(id order by pts desc, diff desc, gf desc, name), '{}') from s;
$$;

-- Phase finale : les deux formats (poules croisées, ou journées → les 4 premiers)
create or replace function public.advance_tournament_internal(tid uuid) returns int
language plpgsql security definer set search_path = public as $$
declare
  t public.tournaments;
  pa uuid[]; pb uuid[]; lg uuid[];
  n int; p int := 2; k int; bits int; r int; s int; i int; j int; rev int;
  ent uuid[]; nxt uuid[];
  byes boolean;
  mm public.matches;
  made int := 0;
  nextseq int;
begin
  select * into t from public.tournaments where id = tid;
  if not found then return 0; end if;

  if t.format = 'journees' then
    -- Journées : seulement une fois le tableau final lancé ; les 4 premiers (ou tous s'ils sont moins)
    if t.final_at is null then return 0; end if;
    if exists (select 1 from public.matches where tournament_id = tid and stage like 'Journée %' and status <> 'termine') then return 0; end if;
    lg := public.league_ranking(tid);
    n := least(coalesce(array_length(lg, 1), 0), 4);
    if n < 2 then return 0; end if;
    while p < n loop p := p * 2; end loop;
    k := p / 2;
    bits := round(ln(k) / ln(2))::int;
    byes := p > n;
    ent := array_fill(null::uuid, array[p]);
    for i in 1 .. k loop
      rev := 0;
      for j in 0 .. bits - 1 loop
        if ((i - 1) >> j) & 1 = 1 then rev := rev | (1 << (bits - 1 - j)); end if;
      end loop;
      ent[2 * rev + 1] := case when i <= n then lg[i] end;
      ent[2 * rev + 2] := case when p + 1 - i <= n then lg[p + 1 - i] end;
    end loop;
  else
    -- Poules tirées au sort par l'appli (jamais les anciennes), une fois toutes les poules finies
    if t.drawn_at is null then return 0; end if;
    if not exists (select 1 from public.matches where tournament_id = tid and stage in ('Poule A', 'Poule B')) then return 0; end if;
    if exists (select 1 from public.matches where tournament_id = tid and stage in ('Poule A', 'Poule B') and status <> 'termine') then return 0; end if;
    pa := public.pool_ranking(tid, 'Poule A');
    pb := public.pool_ranking(tid, 'Poule B');
    n := coalesce(array_length(pa, 1), 0) + coalesce(array_length(pb, 1), 0);
    if n < 2 then return 0; end if;
    while p < n loop p := p * 2; end loop;
    k := p / 2;
    bits := round(ln(k) / ln(2))::int;
    byes := p > n;
    -- paire i = A(i) contre B(k+1-i), rangées pour que les deux 1ers ne se croisent qu'en finale
    ent := array_fill(null::uuid, array[p]);
    for i in 1 .. k loop
      rev := 0;
      for j in 0 .. bits - 1 loop
        if ((i - 1) >> j) & 1 = 1 then rev := rev | (1 << (bits - 1 - j)); end if;
      end loop;
      ent[2 * rev + 1] := pa[i];
      ent[2 * rev + 2] := pb[k + 1 - i];
    end loop;
  end if;

  select coalesce(max(seq), 0) into nextseq from public.matches where tournament_id = tid;
  r := p;
  while r >= 2 loop
    nxt := array_fill(null::uuid, array[greatest(r / 2, 1)]);
    for s in 1 .. r / 2 loop
      if ent[2 * s - 1] is not null and ent[2 * s] is not null then
        select * into mm from public.matches where tournament_id = tid and ko_round = r and slot = s;
        if not found then
          nextseq := nextseq + 1;
          insert into public.matches (tournament_id, home_team_id, away_team_id, stage, status, home_score, away_score, seq, ko_round, slot)
          values (tid, ent[2 * s - 1], ent[2 * s], public.ko_stage(r, r = p and byes), 'a_venir', 0, 0, nextseq, r, s);
          made := made + 1;
        else
          nxt[s] := public.match_winner(mm);
        end if;
      elsif r = p and (ent[2 * s - 1] is not null or ent[2 * s] is not null) then
        nxt[s] := coalesce(ent[2 * s - 1], ent[2 * s]); -- qualifié d'office
      end if;
    end loop;
    exit when r = 2;
    ent := nxt;
    r := r / 2;
  end loop;
  return made;
end $$;
revoke all on function public.advance_tournament_internal(uuid) from public, anon, authenticated;

-- Le Président ajoute une journée (avec sa date) : chaque équipe affronte toutes les autres
create or replace function public.add_matchday(tid uuid, day timestamptz) returns int
language plpgsql security definer set search_path = public as $$
declare
  ids uuid[];
  nday int;
  base int;
  made int;
begin
  if not public.is_admin() then raise exception 'Réservé au Président.'; end if;
  if coalesce((select format from public.tournaments where id = tid), '') <> 'journees' then
    raise exception 'Cette compétition ne se joue pas par journées.';
  end if;
  if (select final_at from public.tournaments where id = tid) is not null then
    raise exception 'Le tableau final est lancé : plus de nouvelle journée.';
  end if;
  select array_agg(id order by name) into ids from public.teams where tournament_id = tid;
  if coalesce(array_length(ids, 1), 0) < 2 then raise exception 'Il faut au moins 2 équipes.'; end if;
  select coalesce(max((regexp_match(stage, '^Journée (\d+)$'))[1]::int), 0) + 1 into nday
    from public.matches where tournament_id = tid and stage like 'Journée %';
  select coalesce(max(seq), 0) into base from public.matches where tournament_id = tid;
  insert into public.matches (tournament_id, home_team_id, away_team_id, stage, kickoff, status, home_score, away_score, seq)
  select tid,
         -- on inverse équipe 1 / équipe 2 une journée sur deux
         case when nday % 2 = 0 then rr.a else rr.h end,
         case when nday % 2 = 0 then rr.h else rr.a end,
         'Journée ' || nday, day, 'a_venir', 0, 0, base + row_number() over (order by rr.rnd, rr.idx)
  from public.round_robin(ids) rr;
  get diagnostics made = row_count;
  return made;
end $$;
revoke all on function public.add_matchday(uuid, timestamptz) from public, anon;
grant execute on function public.add_matchday(uuid, timestamptz) to authenticated;

-- Le Président arrête les journées et lance le tableau final (demies 1er–4e, 2e–3e)
create or replace function public.start_final_table(tid uuid) returns int
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Réservé au Président.'; end if;
  if coalesce((select format from public.tournaments where id = tid), '') <> 'journees' then
    raise exception 'Cette compétition ne se joue pas par journées.';
  end if;
  if not exists (select 1 from public.matches where tournament_id = tid and stage like 'Journée %') then
    raise exception 'Aucune journée jouée pour l''instant.';
  end if;
  if exists (select 1 from public.matches where tournament_id = tid and stage like 'Journée %' and status <> 'termine') then
    raise exception 'Termine d''abord tous les matchs des journées.';
  end if;
  update public.tournaments set final_at = coalesce(final_at, now()) where id = tid;
  return public.advance_tournament_internal(tid);
end $$;
revoke all on function public.start_final_table(uuid) from public, anon;
grant execute on function public.start_final_table(uuid) to authenticated;

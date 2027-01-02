-- =====================================================================
--  17 - Compétitions : poules tirées au sort et phase finale automatique
--  · Le Président tire au sort 2 poules (une fois toutes les équipes inscrites) :
--    chaque équipe joue contre celles de sa poule, dans l'ordre (sans horaire).
--  · Quand les poules sont finies, tout le monde va en phase finale, en croisant les poules
--    (1er A contre dernier B…). S'il manque des équipes, les mieux classés sont qualifiés d'office
--    et les autres jouent un barrage. Chaque tour suivant se crée tout seul.
--  À coller dans Supabase → SQL Editor → Run. Peut être relancé sans risque.
-- =====================================================================

alter table public.matches add column if not exists seq int;      -- ordre des matchs (pas d'horaire)
alter table public.matches add column if not exists ko_round int; -- phase finale : nombre d'équipes du tour (8, 4, 2)
alter table public.matches add column if not exists slot int;     -- phase finale : place dans le tableau
alter table public.tournaments add column if not exists drawn_at timestamptz; -- poules tirées au sort par l'appli

-- Tous contre tous (méthode du cercle) : tour, équipe 1, équipe 2
create or replace function public.round_robin(arr uuid[]) returns table(rnd int, idx int, h uuid, a uuid)
language plpgsql immutable set search_path = public as $$
declare
  t uuid[] := arr;
  m int;
  r int;
  i int;
  last uuid;
begin
  if coalesce(array_length(t, 1), 0) % 2 = 1 then t := t || null::uuid; end if;
  m := coalesce(array_length(t, 1), 0);
  if m < 2 then return; end if;
  for r in 1 .. m - 1 loop
    for i in 1 .. m / 2 loop
      if t[i] is not null and t[m + 1 - i] is not null then
        rnd := r; idx := i;
        -- on alterne qui est « équipe 1 » pour que ce soit équilibré
        if r % 2 = 0 then h := t[i]; a := t[m + 1 - i]; else h := t[m + 1 - i]; a := t[i]; end if;
        return next;
      end if;
    end loop;
    -- rotation : le premier reste, le dernier passe en 2e
    last := t[m];
    t := array[t[1]] || array[last] || t[2:m - 1];
  end loop;
end $$;

-- Classement d'une poule : points (3/1/0), différence de buts, buts marqués, puis nom
create or replace function public.pool_ranking(tid uuid, pool text) returns uuid[]
language sql stable security definer set search_path = public as $$
  with s as (
    select t.id, t.name,
      coalesce(sum(case when (m.home_team_id = t.id and m.home_score > m.away_score) or (m.away_team_id = t.id and m.away_score > m.home_score) then 3
                        when m.home_score = m.away_score then 1 else 0 end), 0) as pts,
      coalesce(sum(case when m.home_team_id = t.id then m.home_score - m.away_score else m.away_score - m.home_score end), 0) as diff,
      coalesce(sum(case when m.home_team_id = t.id then m.home_score else m.away_score end), 0) as gf
    from public.teams t
    left join public.matches m on m.tournament_id = tid and m.stage = pool and m.status = 'termine'
      and (m.home_team_id = t.id or m.away_team_id = t.id)
    where t.tournament_id = tid and t.group_name = pool
    group by t.id, t.name
  )
  select coalesce(array_agg(id order by pts desc, diff desc, gf desc, name), '{}') from s;
$$;

-- Vainqueur d'un match terminé (tirs au but « 3–1 » = équipe 1 – équipe 2), sinon null
create or replace function public.match_winner(m public.matches) returns uuid
language plpgsql immutable as $$
declare p text[];
begin
  if m.status <> 'termine' then return null; end if;
  if m.home_score > m.away_score then return m.home_team_id; end if;
  if m.away_score > m.home_score then return m.away_team_id; end if;
  p := regexp_match(coalesce(m.penalties, ''), '(\d+)\s*[–-]\s*(\d+)');
  if p is null or p[1]::int = p[2]::int then return null; end if;
  return case when p[1]::int > p[2]::int then m.home_team_id else m.away_team_id end;
end $$;

-- Nom du tour
create or replace function public.ko_stage(r int, byes boolean) returns text
language sql immutable as $$
  select case when byes then 'Barrage' when r = 2 then 'Finale' when r = 4 then 'Demi-finale'
              when r = 8 then 'Quart de finale' else 'Huitième de finale' end;
$$;

-- Fait avancer la phase finale : crée chaque match dès que ses deux équipes sont connues (idempotent)
create or replace function public.advance_tournament_internal(tid uuid) returns int
language plpgsql security definer set search_path = public as $$
declare
  pa uuid[]; pb uuid[];
  n int; p int := 2; k int; bits int; r int; s int; i int; j int; rev int;
  ent uuid[]; nxt uuid[];
  byes boolean;
  mm public.matches;
  made int := 0;
  nextseq int;
begin
  -- Seulement les compétitions tirées au sort par l'appli (jamais les anciennes), une fois toutes les poules finies
  if not exists (select 1 from public.tournaments where id = tid and drawn_at is not null) then return 0; end if;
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
  -- 1er tour : paire i = A(i) contre B(k+1-i), rangées pour que les deux 1ers ne se croisent qu'en finale
  ent := array_fill(null::uuid, array[p]);
  for i in 1 .. k loop
    rev := 0;
    for j in 0 .. bits - 1 loop
      if ((i - 1) >> j) & 1 = 1 then rev := rev | (1 << (bits - 1 - j)); end if;
    end loop;
    ent[2 * rev + 1] := pa[i];
    ent[2 * rev + 2] := pb[k + 1 - i];
  end loop;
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
          nxt[s] := null;
        else
          nxt[s] := public.match_winner(mm);
        end if;
      elsif r = p and (ent[2 * s - 1] is not null or ent[2 * s] is not null) then
        -- qualifié d'office (pas d'adversaire dans ce tour)
        nxt[s] := coalesce(ent[2 * s - 1], ent[2 * s]);
      end if;
    end loop;
    exit when r = 2;
    ent := nxt;
    r := r / 2;
  end loop;
  return made;
end $$;
revoke all on function public.advance_tournament_internal(uuid) from public, anon, authenticated;

-- Dès qu'un match se termine (ou que ses tirs au but sont notés) : le tour suivant se crée tout seul
create or replace function public.trg_advance_tournament() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'termine' then
    perform public.advance_tournament_internal(new.tournament_id);
  end if;
  return null;
end $$;
drop trigger if exists advance_tournament on public.matches;
create trigger advance_tournament after update of status, home_score, away_score, penalties on public.matches
  for each row when (new.status = 'termine') execute function public.trg_advance_tournament();

-- Le Président tire au sort les 2 poules et crée les matchs de poule (refaisable tant qu'aucun match n'est joué)
create or replace function public.draw_pools(tid uuid) returns int
language plpgsql security definer set search_path = public as $$
declare
  ids uuid[];
  n int;
  na int;
  made int;
begin
  if not public.is_admin() then raise exception 'Réservé au Président.'; end if;
  if exists (select 1 from public.matches where tournament_id = tid and status <> 'a_venir') then
    raise exception 'Des matchs ont déjà commencé : le tirage ne peut plus être refait.';
  end if;
  select array_agg(id order by random()) into ids from public.teams where tournament_id = tid;
  n := coalesce(array_length(ids, 1), 0);
  if n < 3 then raise exception 'Il faut au moins 3 équipes pour faire 2 poules.'; end if;
  delete from public.matches where tournament_id = tid;
  na := ceil(n / 2.0)::int;
  update public.teams set group_name = case when id = any (ids[1:na]) then 'Poule A' else 'Poule B' end where tournament_id = tid;
  -- Matchs de poule, tour par tour, en alternant poule A et poule B
  with games as (
    select rr.rnd, 1 as pool, rr.idx, rr.h, rr.a from public.round_robin(ids[1:na]) rr
    union all
    select rr.rnd, 2, rr.idx, rr.h, rr.a from public.round_robin(ids[na + 1:n]) rr
  )
  insert into public.matches (tournament_id, home_team_id, away_team_id, stage, status, home_score, away_score, seq)
  select tid, g.h, g.a, case when g.pool = 1 then 'Poule A' else 'Poule B' end, 'a_venir', 0, 0,
         row_number() over (order by g.rnd, g.idx, g.pool)
  from games g;
  get diagnostics made = row_count;
  update public.tournaments set drawn_at = now() where id = tid;
  return made;
end $$;
revoke all on function public.draw_pools(uuid) from public, anon;
grant execute on function public.draw_pools(uuid) to authenticated;

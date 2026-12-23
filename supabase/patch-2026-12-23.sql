-- =====================================================================
--  FIFAC · mise à jour du 23 décembre 2026 : Ligue FIFAC
--  Chaque five officiel devient un mini-championnat : équipes, matchs,
--  buteurs et gardiens. Sur la saison : le Pichichi et le Mur FIFAC.
--  À coller dans Supabase → SQL Editor → Run (une seule fois).
-- =====================================================================

-- La soirée : les équipes et les réglages (une ligne par five)
create table if not exists public.five_leagues (
  id uuid primary key references public.fives(id) on delete cascade,
  teams jsonb not null default '[]'::jsonb,
  fields int not null default 1 check (fields between 1 and 2),
  minutes int not null default 12 check (minutes between 4 and 30),
  cycles int not null default 1 check (cycles between 1 and 10),
  status text not null default 'equipes' check (status in ('equipes', 'direct', 'fini')),
  started_at timestamptz,
  updated_at timestamptz not null default now()
);

-- Les matchs de la soirée
create table if not exists public.five_league_matches (
  id text primary key, -- « id du five:numéro »
  five_id uuid not null references public.fives(id) on delete cascade,
  n int not null,
  slot int not null default 0,
  field int not null default 1 check (field between 1 and 2),
  home int not null,
  away int not null,
  status text not null default 'a_venir' check (status in ('a_venir', 'en_cours', 'fini')),
  started_at timestamptz,
  home_keeper uuid, -- inscription du gardien (null : sans gardien)
  away_keeper uuid
);
create index if not exists five_league_matches_five on public.five_league_matches (five_id);

-- Les buts
create table if not exists public.five_league_goals (
  id uuid primary key default gen_random_uuid(),
  five_id uuid not null references public.fives(id) on delete cascade,
  match_id text not null references public.five_league_matches(id) on delete cascade,
  team int not null,
  scorer uuid, -- inscription du buteur (null : contre son camp / inconnu)
  user_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists five_league_goals_five on public.five_league_goals (five_id);

-- Tout le monde (membres) suit en direct ; le Président et les admins rentrent les scores
do $$
declare t text;
begin
  foreach t in array array['five_leagues', 'five_league_matches', 'five_league_goals'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "lecture membres" on public.%I', t);
    execute format('create policy "lecture membres" on public.%I for select using (public.is_member())', t);
    execute format('drop policy if exists "staff gère" on public.%I', t);
    execute format('create policy "staff gère" on public.%I for all using (public.is_staff()) with check (public.is_staff())', t);
  end loop;
end $$;

-- Mise à jour automatique de updated_at
create or replace function public.five_leagues_touch() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists five_leagues_touch on public.five_leagues;
create trigger five_leagues_touch before update on public.five_leagues
  for each row execute function public.five_leagues_touch();

-- Une soirée ne se lance que pour un five officiel
create or replace function public.five_leagues_officiel() returns trigger
language plpgsql as $$
begin
  if coalesce((select kind from public.fives where id = new.id), 'entrainement') <> 'officiel' then
    raise exception 'La Ligue FIFAC ne se joue qu''aux fives officiels.';
  end if;
  return new;
end $$;
drop trigger if exists five_leagues_officiel on public.five_leagues;
create trigger five_leagues_officiel before insert on public.five_leagues
  for each row execute function public.five_leagues_officiel();

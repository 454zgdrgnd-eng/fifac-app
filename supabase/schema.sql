-- =====================================================================
--  FIFAC — base de données Supabase
--  À coller en une fois dans Supabase > SQL Editor > New query > Run
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Tables ----------

create table public.tournaments (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  edition text,
  date timestamptz,
  location text,
  referees text,
  description text,
  status text not null default 'a_venir' check (status in ('a_venir','en_cours','termine')),
  registrations_open boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  name text not null,
  group_name text,
  color text
);

create table public.players (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  name text not null,
  number int,
  position text check (position in ('Gardien','Défenseur','Milieu','Attaquant'))
);

create table public.matches (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  home_team_id uuid not null references public.teams(id) on delete cascade,
  away_team_id uuid not null references public.teams(id) on delete cascade,
  stage text not null default 'Poule A',
  kickoff timestamptz,
  home_score int not null default 0,
  away_score int not null default 0,
  status text not null default 'a_venir' check (status in ('a_venir','en_direct','termine')),
  motm_player_id uuid references public.players(id) on delete set null
);

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete cascade,
  minute int
);

create table public.awards (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  category text not null check (category in ('soulier_or','mvp_finale','meilleur_gardien','meilleur_defenseur')),
  player_id uuid not null references public.players(id) on delete cascade,
  unique (tournament_id, category)
);

create table public.articles (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  subtitle text,
  body text not null,
  category text not null default 'une' check (category in ('une','communique','satire')),
  published_at timestamptz not null default now()
);

create table public.registrations (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  full_name text not null check (char_length(full_name) between 2 and 80),
  phone text not null check (char_length(phone) between 8 and 25),
  position text,
  message text check (message is null or char_length(message) <= 500),
  created_at timestamptz not null default now()
);

-- Vote des organisateurs pour le MVP de la finale (secret, réservé aux admins)
create table public.motm_votes (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  voter_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (match_id, voter_id)
);

-- Comptes autorisés à gérer l'appli (président + équipe FIFAC)
create table public.admins (
  id uuid primary key references auth.users(id) on delete cascade
);

create index on public.teams (tournament_id);
create index on public.players (team_id);
create index on public.matches (tournament_id);
create index on public.goals (match_id);
create index on public.motm_votes (match_id);

-- ---------- Sécurité (RLS) ----------

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where id = auth.uid());
$$;

alter table public.tournaments   enable row level security;
alter table public.teams         enable row level security;
alter table public.players       enable row level security;
alter table public.matches       enable row level security;
alter table public.goals         enable row level security;
alter table public.awards        enable row level security;
alter table public.articles      enable row level security;
alter table public.registrations enable row level security;
alter table public.motm_votes    enable row level security;
alter table public.admins        enable row level security;

-- Tout le monde peut LIRE le contenu public ; seuls les admins écrivent.
do $$
declare t text;
begin
  foreach t in array array['tournaments','teams','players','matches','goals','awards','articles'] loop
    execute format('create policy "lecture publique" on public.%I for select using (true)', t);
    execute format('create policy "admin écrit" on public.%I for all using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

-- Votes MVP : seuls les organisateurs (admins) voient et votent, une voix chacun
create policy "admins voient les votes" on public.motm_votes for select using (public.is_admin());
create policy "admin vote" on public.motm_votes for insert with check (public.is_admin() and voter_id = auth.uid());
create policy "admin change son vote" on public.motm_votes for update using (public.is_admin() and voter_id = auth.uid());
create policy "admin retire son vote" on public.motm_votes for delete using (public.is_admin() and voter_id = auth.uid());

-- Inscriptions : tout le monde peut s'inscrire (si ouvert), seuls les admins lisent
create policy "s'inscrire" on public.registrations for insert with check (
  exists (select 1 from public.tournaments t where t.id = tournament_id and t.registrations_open)
);
create policy "admin lit inscriptions" on public.registrations for select using (public.is_admin());
create policy "admin supprime inscriptions" on public.registrations for delete using (public.is_admin());

-- Un admin peut vérifier qu'il est admin
create policy "admin se voit" on public.admins for select using (id = auth.uid() or public.is_admin());
create policy "admin gère les admins" on public.admins for insert with check (public.is_admin());
create policy "admin retire un admin" on public.admins for delete using (public.is_admin());


-- ---------- Équipe de la semaine (fives) ----------
create table public.weekly_teams (
  id uuid primary key default gen_random_uuid(),
  date timestamptz not null default now(),
  title text,
  location text,
  players jsonb not null default '[]'::jsonb,  -- [{ "name": "...", "note": "..." }] : GB, DEF, DEF, ATT, ATT, + remplaçant (facultatif)
  star_index int check (star_index between 0 and 5),
  created_at timestamptz not null default now()
);
alter table public.weekly_teams enable row level security;
create policy "lecture publique" on public.weekly_teams for select using (true);
create policy "admin écrit" on public.weekly_teams for all using (public.is_admin()) with check (public.is_admin());

-- =====================================================================
--  Comptes joueurs, profils et Hall of Fame
-- =====================================================================

-- Profil public (pseudo) — 1 par compte
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  pseudo text not null unique check (char_length(pseudo) between 2 and 20),
  position text check (position in ('Gardien','Défenseur','Milieu','Attaquant')),
  created_at timestamptz not null default now()
);

-- Vrai nom : visible uniquement par le joueur et les admins
create table public.profile_identities (
  id uuid primary key references public.profiles(id) on delete cascade,
  first_name text not null,
  last_name text not null
);

-- Palmarès d'avant l'appli (saisi par les admins)
create table public.profile_legacy (
  id uuid primary key references public.profiles(id) on delete cascade,
  titles int not null default 0 check (titles >= 0),
  awards int not null default 0 check (awards >= 0)
);

alter table public.players add column profile_id uuid references public.profiles(id) on delete set null;
create index on public.players (profile_id);

alter table public.profiles           enable row level security;
alter table public.profile_identities enable row level security;
alter table public.profile_legacy     enable row level security;

create policy "lecture publique" on public.profiles for select using (true);
create policy "créer son profil" on public.profiles for insert with check (id = auth.uid());
create policy "modifier son profil" on public.profiles for update using (id = auth.uid() or public.is_admin());
create policy "admin supprime" on public.profiles for delete using (public.is_admin());

create policy "voir son nom" on public.profile_identities for select using (id = auth.uid() or public.is_admin());
create policy "créer son nom" on public.profile_identities for insert with check (id = auth.uid());
create policy "modifier son nom" on public.profile_identities for update using (id = auth.uid() or public.is_admin());

create policy "lecture publique" on public.profile_legacy for select using (true);
create policy "admin écrit" on public.profile_legacy for all using (public.is_admin()) with check (public.is_admin());

-- Suppression de compte depuis l'appli (exigée par Apple)
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'non connecté'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- =====================================================================
--  Likes et commentaires du Journal (+ signalements pour la modération)
-- =====================================================================

create table public.article_likes (
  id uuid primary key default gen_random_uuid(),
  article_id uuid not null references public.articles(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (article_id, user_id)
);

create table public.article_comments (
  id uuid primary key default gen_random_uuid(),
  article_id uuid not null references public.articles(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index on public.article_comments (article_id);

create table public.comment_reports (
  id uuid primary key default gen_random_uuid(),
  comment_id uuid not null references public.article_comments(id) on delete cascade,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (comment_id, reporter_id)
);

alter table public.article_likes    enable row level security;
alter table public.article_comments enable row level security;
alter table public.comment_reports  enable row level security;

create policy "lecture publique" on public.article_likes for select using (true);
create policy "liker" on public.article_likes for insert with check (user_id = auth.uid());
create policy "retirer son like" on public.article_likes for delete using (user_id = auth.uid());

create policy "lecture publique" on public.article_comments for select using (true);
create policy "commenter" on public.article_comments for insert with check (user_id = auth.uid());
create policy "supprimer" on public.article_comments for delete using (user_id = auth.uid() or public.is_admin());

create policy "signaler" on public.comment_reports for insert with check (reporter_id = auth.uid());
create policy "admin lit" on public.comment_reports for select using (public.is_admin());
create policy "admin traite" on public.comment_reports for delete using (public.is_admin());

-- =====================================================================
--  Arbitres (désignés par compétition)
-- =====================================================================

create table public.tournament_referees (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  unique (tournament_id, profile_id)
);
alter table public.tournament_referees enable row level security;
create policy "lecture publique" on public.tournament_referees for select using (true);
create policy "admin écrit" on public.tournament_referees for all using (public.is_admin()) with check (public.is_admin());

create or replace function public.is_referee(t uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.tournament_referees where tournament_id = t and profile_id = auth.uid());
$$;

-- L'arbitre peut tenir la feuille de match de SA compétition (score, statut, buts, homme du match)
create policy "arbitre met à jour" on public.matches for update
  using (public.is_referee(tournament_id)) with check (public.is_referee(tournament_id));
create policy "arbitre gère les buts" on public.goals for all
  using (public.is_referee((select m.tournament_id from public.matches m where m.id = match_id)))
  with check (public.is_referee((select m.tournament_id from public.matches m where m.id = match_id)));

-- =====================================================================
--  Fives : inscriptions, places, liste d'attente, paiements
-- =====================================================================

create table public.fives (
  id uuid primary key default gen_random_uuid(),
  date timestamptz not null,
  location text,
  capacity int not null default 10 check (capacity between 2 and 100),
  price text,
  notes text,
  status text not null default 'ouvert' check (status in ('ouvert','ferme')),
  created_at timestamptz not null default now()
);

create table public.five_signups (
  id uuid primary key default gen_random_uuid(),
  five_id uuid not null references public.fives(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (five_id, user_id)
);

-- Statut « payé » : visible et modifiable uniquement par les admins
create table public.five_payments (
  id uuid primary key references public.five_signups(id) on delete cascade,
  paid boolean not null default false
);

alter table public.fives         enable row level security;
alter table public.five_signups  enable row level security;
alter table public.five_payments enable row level security;

create policy "lecture publique" on public.fives for select using (true);
create policy "admin écrit" on public.fives for all using (public.is_admin()) with check (public.is_admin());

create policy "lecture publique" on public.five_signups for select using (true);
create policy "s'inscrire" on public.five_signups for insert with check (
  user_id = auth.uid() and exists (select 1 from public.fives f where f.id = five_id and f.status = 'ouvert')
);
create policy "se désinscrire" on public.five_signups for delete using (user_id = auth.uid() or public.is_admin());

create policy "admin paiements" on public.five_payments for all using (public.is_admin()) with check (public.is_admin());

-- =====================================================================
--  Rubrique vidéo Foot Sans Filtre (dans les articles)
-- =====================================================================

alter table public.articles add column video_url text;
alter table public.articles add column link_url text;
alter table public.articles drop constraint if exists articles_category_check;
alter table public.articles add constraint articles_category_check check (category in ('une','communique','satire','fsf'));

-- Stockage des vidéos (lecture publique, envoi par les admins)
insert into storage.buckets (id, name, public) values ('videos', 'videos', true) on conflict (id) do nothing;
create policy "admin envoie des vidéos" on storage.objects for insert to authenticated
  with check (bucket_id = 'videos' and public.is_admin());
create policy "admin supprime des vidéos" on storage.objects for delete to authenticated
  using (bucket_id = 'videos' and public.is_admin());

-- =====================================================================
--  Notifications push (envoyées par la base via Expo)
-- =====================================================================

create extension if not exists pg_net;

create table public.push_tokens (
  token text primary key,
  user_id uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.push_tokens enable row level security; -- aucune lecture depuis l'appli

create or replace function public.register_push_token(t text) returns void
language sql security definer set search_path = public as $$
  insert into public.push_tokens (token, user_id) values (t, auth.uid())
  on conflict (token) do update set user_id = excluded.user_id, updated_at = now();
$$;
grant execute on function public.register_push_token(text) to anon, authenticated;

-- Envoie une notification à tous les téléphones (par paquets de 100)
create or replace function public.send_push(title text, body text, data jsonb default '{}') returns void
language plpgsql security definer set search_path = public as $$
declare batch jsonb;
begin
  for batch in
    select jsonb_agg(jsonb_build_object('to', token, 'title', title, 'body', body, 'sound', 'default', 'data', data))
    from (select token, (row_number() over () - 1) / 100 as g from public.push_tokens) t group by g
  loop
    perform net.http_post(
      url := 'https://exp.host/--/api/v2/push/send',
      body := batch,
      headers := '{"Content-Type":"application/json"}'::jsonb
    );
  end loop;
end $$;
revoke all on function public.send_push(text, text, jsonb) from public, anon, authenticated;

-- Bouton « Annoncer » de l'espace président (ex. : le live commence)
create or replace function public.notify_all(title text, body text, url text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'réservé aux admins'; end if;
  perform public.send_push(title, body, jsonb_build_object('url', url));
end $$;
grant execute on function public.notify_all(text, text, text) to authenticated;

-- Notifications automatiques
create or replace function public.trg_match_live() returns trigger
language plpgsql security definer set search_path = public as $$
declare h text; a text;
begin
  if new.status = 'en_direct' and old.status is distinct from 'en_direct' then
    select name into h from public.teams where id = new.home_team_id;
    select name into a from public.teams where id = new.away_team_id;
    perform public.send_push('🔴 Match en direct', coalesce(h,'') || ' – ' || coalesce(a,'') || ' · ' || new.stage,
      jsonb_build_object('url', '/match/' || new.id));
  end if;
  return new;
end $$;
create trigger match_live after update on public.matches for each row execute function public.trg_match_live();

create or replace function public.trg_weekly() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.send_push('⭐ Équipe de la semaine', 'Le 5 type du five est sorti. Tu es dedans ?',
    jsonb_build_object('url', '/equipe-semaine'));
  return new;
end $$;
create trigger weekly_published after insert on public.weekly_teams for each row execute function public.trg_weekly();

create or replace function public.trg_registrations() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.registrations_open and not coalesce(old.registrations_open, false) then
    perform public.send_push('📝 Inscriptions ouvertes', new.name || ' : inscris-toi dans l''appli !',
      jsonb_build_object('url', '/inscription'));
  end if;
  return new;
end $$;
create trigger registrations_opened after insert or update on public.tournaments for each row execute function public.trg_registrations();

create or replace function public.trg_five() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.send_push('⚽ Nouveau five', coalesce(new.location, 'Five') || ' · ' || new.capacity || ' places. Réserve ta place !',
    jsonb_build_object('url', '/five/' || new.id));
  return new;
end $$;
create trigger five_created after insert on public.fives for each row execute function public.trg_five();

-- =====================================================================
--  Notes des joueurs après chaque five (par les organisateurs)
-- =====================================================================

create table public.five_ratings (
  id uuid primary key default gen_random_uuid(),
  five_id uuid not null references public.fives(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  rating numeric(3,1) not null check (rating between 0 and 10),
  unique (five_id, user_id)
);
alter table public.five_ratings enable row level security;
create policy "lecture publique" on public.five_ratings for select using (true);
create policy "admin note" on public.five_ratings for all using (public.is_admin()) with check (public.is_admin());

-- =====================================================================
--  Jeu : Pronos FIFAC
-- =====================================================================

create table public.predictions (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  home int not null check (home between 0 and 30),
  away int not null check (away between 0 and 30),
  created_at timestamptz not null default now(),
  unique (match_id, user_id)
);
alter table public.predictions enable row level security;

create or replace function public.match_open(m uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.matches where id = m and status = 'a_venir' and (kickoff is null or kickoff > now()));
$$;

-- Ses propres pronos à tout moment ; ceux des autres une fois le match commencé
create policy "voir les pronos" on public.predictions for select
  using (user_id = auth.uid() or not public.match_open(match_id));
create policy "pronostiquer" on public.predictions for insert
  with check (user_id = auth.uid() and public.match_open(match_id));
create policy "changer son prono" on public.predictions for update
  using (user_id = auth.uid() and public.match_open(match_id));

-- =====================================================================
--  Jeu : FIFAC Manager
-- =====================================================================

create table public.manager_leagues (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 3 and 40),
  code text not null unique,
  created_by uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'mercato' check (status in ('mercato','en_cours','termine')),
  budget int not null default 500,
  max_managers int not null default 10 check (max_managers between 5 and 10),
  started_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.manager_members (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.manager_leagues(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  team_name text not null check (char_length(team_name) between 2 and 24),
  unique (league_id, user_id)
);

create table public.manager_bids (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.manager_leagues(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  player_id uuid not null references public.profiles(id) on delete cascade,
  amount int not null check (amount > 0),
  unique (league_id, user_id, player_id)
);

create table public.manager_squads (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.manager_leagues(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  player_id uuid not null references public.profiles(id) on delete cascade,
  price int not null default 1,
  unique (league_id, player_id) -- un joueur = une seule équipe par ligue
);

create table public.manager_lineups (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.manager_leagues(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  five_id uuid not null references public.fives(id) on delete cascade,
  players uuid[] not null,
  unique (league_id, user_id, five_id)
);

alter table public.manager_leagues enable row level security;
alter table public.manager_members enable row level security;
alter table public.manager_bids    enable row level security;
alter table public.manager_squads  enable row level security;
alter table public.manager_lineups enable row level security;

create or replace function public.league_status(l uuid) returns text
language sql stable security definer set search_path = public as $$
  select status from public.manager_leagues where id = l;
$$;
create or replace function public.is_league_creator(l uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.manager_leagues where id = l and created_by = auth.uid());
$$;
create or replace function public.is_league_member(l uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.manager_members where league_id = l and user_id = auth.uid());
$$;
create or replace function public.league_has_room(l uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select (select count(*) from public.manager_members where league_id = l)
       < (select max_managers from public.manager_leagues where id = l);
$$;

create policy "voir les ligues" on public.manager_leagues for select using (auth.uid() is not null);
create policy "créer une ligue" on public.manager_leagues for insert with check (created_by = auth.uid());
create policy "le créateur gère" on public.manager_leagues for update using (created_by = auth.uid());
create policy "le créateur supprime" on public.manager_leagues for delete using (created_by = auth.uid() or public.is_admin());

create policy "voir les managers" on public.manager_members for select using (auth.uid() is not null);
create policy "rejoindre" on public.manager_members for insert with check (
  user_id = auth.uid() and public.league_status(league_id) = 'mercato' and public.league_has_room(league_id)
);
create policy "quitter pendant le mercato" on public.manager_members for delete
  using (user_id = auth.uid() and public.league_status(league_id) = 'mercato');

-- Enchères secrètes : chacun voit les siennes ; tout est dévoilé une fois le mercato clos
create policy "voir les offres" on public.manager_bids for select
  using (user_id = auth.uid() or public.league_status(league_id) <> 'mercato');
create policy "faire une offre" on public.manager_bids for insert
  with check (user_id = auth.uid() and public.is_league_member(league_id) and public.league_status(league_id) = 'mercato');
create policy "changer son offre" on public.manager_bids for update
  using (user_id = auth.uid() and public.league_status(league_id) = 'mercato');
create policy "retirer son offre" on public.manager_bids for delete
  using (user_id = auth.uid() and public.league_status(league_id) = 'mercato');

create policy "voir les effectifs" on public.manager_squads for select using (auth.uid() is not null);
create policy "attribuer (créateur) ou recruter un joueur libre" on public.manager_squads for insert with check (
  public.is_league_creator(league_id)
  or (user_id = auth.uid() and public.is_league_member(league_id) and public.league_status(league_id) = 'en_cours' and price = 1)
);
create policy "libérer un joueur" on public.manager_squads for delete using (user_id = auth.uid());

create policy "voir les compos" on public.manager_lineups for select using (auth.uid() is not null);
create policy "faire sa compo" on public.manager_lineups for insert
  with check (user_id = auth.uid() and public.is_league_member(league_id));
create policy "changer sa compo" on public.manager_lineups for update
  using (user_id = auth.uid() and not exists (select 1 from public.five_ratings r where r.five_id = manager_lineups.five_id));

-- =====================================================================
--  Paiement des inscriptions (lien Revolut + case « Payé » cochée par les admins)
-- =====================================================================
alter table public.tournaments add column price text;
alter table public.registrations add column paid boolean not null default false;
create policy "admin met à jour les inscriptions" on public.registrations for update using (public.is_admin());
-- Un joueur ne peut pas se déclarer « payé » lui-même
drop policy "s'inscrire" on public.registrations;
create policy "s'inscrire" on public.registrations for insert with check (
  not paid and exists (select 1 from public.tournaments t where t.id = tournament_id and t.registrations_open)
);

-- =====================================================================
--  Palmarès : vainqueur déclaré, tirs au but, récompenses passeur/coach, saisons
-- =====================================================================
alter table public.tournaments add column winner_team_id uuid references public.teams(id) on delete set null;
alter table public.matches add column penalties text;
alter table public.awards drop constraint if exists awards_category_check;
alter table public.awards add constraint awards_category_check
  check (category in ('soulier_or','mvp_finale','meilleur_gardien','meilleur_defenseur','meilleur_passeur','meilleur_coach'));

create table public.season_awards (
  id uuid primary key default gen_random_uuid(),
  season text not null,            -- « 2025 »
  title text not null,             -- « Ballon d'Or », « Soulier d'or de la saison »…
  rank int,                        -- 1, 2, 3 pour le podium du Ballon d'Or
  player_name text not null,
  profile_id uuid references public.profiles(id) on delete set null
);
alter table public.season_awards enable row level security;
create policy "lecture publique" on public.season_awards for select using (true);
create policy "admin écrit" on public.season_awards for all using (public.is_admin()) with check (public.is_admin());

-- =====================================================================
--  Stats privées par tournoi : défenseur du match, gardien du match,
--  clean sheets des gardiens. Elles comptent dans les classements de la
--  saison mais ne sont lisibles que par les admins.
-- =====================================================================
create table public.player_stats (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  goals int not null default 0,
  defender_motm int not null default 0,
  keeper_motm int not null default 0,
  keeper_clean_sheets int not null default 0,
  unique (tournament_id, player_id)
);
alter table public.player_stats enable row level security;
create policy "admin lit et écrit" on public.player_stats for all using (public.is_admin()) with check (public.is_admin());

-- Désignations privées de chaque match : défenseur et gardien du match.
create table public.match_private (
  id uuid primary key references public.matches(id) on delete cascade,
  defender_id uuid references public.players(id) on delete set null,
  keeper_id uuid references public.players(id) on delete set null
);
alter table public.match_private enable row level security;
create policy "admin ou arbitre" on public.match_private for all
  using (public.is_admin() or public.is_referee((select m.tournament_id from public.matches m where m.id = match_private.id)))
  with check (public.is_admin() or public.is_referee((select m.tournament_id from public.matches m where m.id = match_private.id)));

-- Un total de points par joueur, sans le détail (barème : src/config.ts).
-- Clean sheets des gardiens : importées (player_stats) ou calculées depuis les scores.
create or replace function public.season_bonus()
returns table (player_id uuid, ballon int, glove int)
language sql stable security definer set search_path = public as $$
  with rows as (
    select s.player_id,
           s.defender_motm * 1 + s.keeper_motm * 1 + s.keeper_clean_sheets * 2 as ballon,
           s.keeper_motm * 2 + s.keeper_clean_sheets * 3 as glove
    from public.player_stats s
    union all
    select mp.defender_id, 1, 0 from public.match_private mp where mp.defender_id is not null
    union all
    select mp.keeper_id, 1, 2 from public.match_private mp where mp.keeper_id is not null
    union all
    select p.id, 2, 3
    from public.matches m
    join public.players p on p.position = 'Gardien'
      and ((p.team_id = m.home_team_id and m.away_score = 0) or (p.team_id = m.away_team_id and m.home_score = 0))
    where m.status = 'termine'
      and not exists (select 1 from public.player_stats s where s.tournament_id = m.tournament_id)
  )
  select player_id, sum(ballon)::int, sum(glove)::int from rows group by player_id;
$$;
grant execute on function public.season_bonus() to anon, authenticated;

-- =====================================================================
--  Fil photos : les joueurs publient leurs photos de foot (événements,
--  fives), avec likes, commentaires, signalements et modération.
-- =====================================================================
create table public.photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  image_url text not null,
  caption text check (char_length(caption) <= 300),
  tournament_id uuid references public.tournaments(id) on delete set null,
  five_id uuid references public.fives(id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.photos (created_at desc);

create table public.photo_likes (
  id uuid primary key default gen_random_uuid(),
  photo_id uuid not null references public.photos(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (photo_id, user_id)
);

create table public.photo_comments (
  id uuid primary key default gen_random_uuid(),
  photo_id uuid not null references public.photos(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index on public.photo_comments (photo_id);

create table public.photo_reports (
  id uuid primary key default gen_random_uuid(),
  photo_id uuid not null references public.photos(id) on delete cascade,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (photo_id, reporter_id)
);

alter table public.photos         enable row level security;
alter table public.photo_likes    enable row level security;
alter table public.photo_comments enable row level security;
alter table public.photo_reports  enable row level security;

create policy "lecture publique" on public.photos for select using (true);
create policy "auteur publie" on public.photos for insert to authenticated with check (user_id = auth.uid());
create policy "auteur ou admin supprime" on public.photos for delete using (user_id = auth.uid() or public.is_admin());

create policy "lecture publique" on public.photo_likes for select using (true);
create policy "chacun like" on public.photo_likes for insert to authenticated with check (user_id = auth.uid());
create policy "chacun retire son like" on public.photo_likes for delete using (user_id = auth.uid());

create policy "lecture publique" on public.photo_comments for select using (true);
create policy "chacun commente" on public.photo_comments for insert to authenticated with check (user_id = auth.uid());
create policy "auteur ou admin supprime" on public.photo_comments for delete using (user_id = auth.uid() or public.is_admin());

create policy "chacun signale" on public.photo_reports for insert to authenticated with check (reporter_id = auth.uid());
create policy "admin lit les signalements" on public.photo_reports for select using (public.is_admin());
create policy "admin traite les signalements" on public.photo_reports for delete using (public.is_admin());

-- Photos : 10 Mo max, chacun dans son dossier (photos/<son id>/...)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 10485760, array['image/jpeg','image/png','image/heic','image/webp'])
on conflict (id) do nothing;
create policy "joueur envoie ses photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "joueur ou admin supprime une photo" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- Pseudos uniques sans tenir compte des majuscules, accents, espaces et ponctuation
-- (« AliGoal », « ali goal » et « Ali-Goal » = le même pseudo).
create extension if not exists unaccent with schema public;
create or replace function public.pseudo_key(p text) returns text
language sql immutable as $$ select regexp_replace(lower(public.unaccent('public.unaccent', p)), '[^a-z0-9]', '', 'g') $$;
create unique index profiles_pseudo_norm_idx on public.profiles (public.pseudo_key(pseudo));

-- =====================================================================
--  Appli réservée à la communauté : code d'invitation
--  Sans compte membre, on ne voit que les résultats des tournois
--  (le dernier événement dans l'appli) et la page de connexion.
-- =====================================================================
create table public.app_settings (
  id int primary key default 1 check (id = 1),
  invite_code text not null default 'FIFAC2027'
);
insert into public.app_settings (id) values (1) on conflict do nothing;
alter table public.app_settings enable row level security;
create policy "admin lit et change le code" on public.app_settings for all using (public.is_admin()) with check (public.is_admin());

create table public.members (
  id uuid primary key references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now()
);
alter table public.members enable row level security;
create policy "chacun se voit" on public.members for select using (id = auth.uid() or public.is_admin());
create policy "admin gère" on public.members for all using (public.is_admin()) with check (public.is_admin());

create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members where id = auth.uid()) or public.is_admin();
$$;

-- Vérifie le code et ouvre l'accès membre au compte connecté
create or replace function public.redeem_invite(code text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Connecte-toi d''abord.'; end if;
  if not exists (select 1 from public.app_settings where upper(trim(invite_code)) = upper(trim(code))) then
    raise exception 'Code d''invitation incorrect.';
  end if;
  insert into public.members (id) values (auth.uid()) on conflict do nothing;
  return true;
end $$;
grant execute on function public.redeem_invite(text) to authenticated;

-- Les comptes déjà créés restent membres
insert into public.members (id) select id from public.profiles on conflict do nothing;

-- Créer son profil : seulement avec un code d'invitation validé
drop policy "créer son profil" on public.profiles;
create policy "créer son profil" on public.profiles for insert with check (id = auth.uid() and public.is_member());

-- Contenu de la communauté : lisible seulement par les membres
do $$
declare t text;
begin
  foreach t in array array['articles','weekly_teams','profiles','profile_legacy','article_likes','article_comments',
                           'fives','five_signups','five_ratings','season_awards','photos','photo_likes','photo_comments'] loop
    execute format('drop policy if exists "lecture publique" on public.%I', t);
    execute format('create policy "lecture membres" on public.%I for select using (public.is_member())', t);
  end loop;
end $$;

-- =====================================================================
--  Photos des joueurs et joueur / gardien du mois
-- =====================================================================
alter table public.profiles add column avatar_url text;

create table public.monthly_awards (
  id uuid primary key default gen_random_uuid(),
  month text not null check (month ~ '^[0-9]{4}-[0-9]{2}$'), -- AAAA-MM
  category text not null check (category in ('joueur','gardien')),
  name text not null,
  profile_id uuid references public.profiles(id) on delete set null,
  note text,
  quote text,
  photo_url text,
  created_at timestamptz not null default now(),
  unique (month, category)
);
alter table public.monthly_awards add column if not exists quote text;
alter table public.monthly_awards enable row level security;
create policy "lecture membres" on public.monthly_awards for select using (public.is_member());
create policy "admin écrit" on public.monthly_awards for all using (public.is_admin()) with check (public.is_admin());

create or replace function public.trg_monthly() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.send_push(case when new.category = 'joueur' then '🏅 Joueur du mois' else '🧤 Gardien du mois' end,
    new.name || ' est élu ' || case when new.category = 'joueur' then 'joueur' else 'gardien' end || ' du mois !',
    jsonb_build_object('url', '/equipe-semaine'));
  return new;
end $$;
create trigger monthly_published after insert on public.monthly_awards for each row execute function public.trg_monthly();

-- =====================================================================
--  Liaison d'un compte à son nom dans l'historique (palmarès d'avant l'appli)
--  L'appli la fait toute seule si prénom + nom correspondent à un joueur connu.
--  Un joueur ne peut se relier qu'à son propre nom (l'admin peut tout corriger).
-- =====================================================================
alter table public.profiles add column if not exists player_key text;
create unique index if not exists profiles_player_key on public.profiles (player_key) where player_key is not null;

create or replace function public.guard_player_key() returns trigger
language plpgsql security definer set search_path = public as $$
declare ident text;
begin
  if new.player_key is not distinct from old.player_key or new.player_key is null or public.is_admin() then
    return new;
  end if;
  select public.pseudo_key(first_name || last_name) into ident from public.profile_identities where id = new.id;
  if ident is distinct from new.player_key then
    raise exception 'Ce nom ne correspond pas à ton identité.';
  end if;
  return new;
end $$;
create trigger trg_player_key before update of player_key on public.profiles
  for each row execute function public.guard_player_key();

-- Pages des unes du Journal (images), dans l'ordre
alter table public.articles add column if not exists pages text[];

-- Cartes des joueurs (façon FUT), réglées par le président seul : photo, note, 6 stats.
-- Clé : id du compte, ou « n:nom-normalisé » pour un joueur sans compte.
create table if not exists public.player_cards (
  id text primary key,
  url text,
  rating int check (rating between 1 and 99),
  stats int[] check (stats is null or array_length(stats, 1) = 6),
  name text,
  updated_at timestamptz not null default now()
);
alter table public.player_cards add column if not exists name text;
alter table public.player_cards enable row level security;
create policy "membres lisent" on public.player_cards for select using (public.is_member() or public.is_admin());
create policy "admin écrit" on public.player_cards for all using (public.is_admin()) with check (public.is_admin());

-- Noms des inscrits d'un tournoi, lisibles par les membres (sans téléphone ni paiement)
create or replace function public.registered_names(tid uuid)
returns table (full_name text, "position" text)
language sql stable security definer set search_path = public as $$
  select r.full_name, r.position from public.registrations r
  where r.tournament_id = tid and (public.is_member() or public.is_admin())
  order by r.created_at
$$;

-- Cartes spéciales (façon FUT : équipe de la semaine, joueur du mois…), données par le président seul
create table if not exists public.card_types (
  id text primary key,
  name text not null,
  icon text not null default 'star',
  color text not null default '#5B2C83',
  sort int not null default 100
);
insert into public.card_types (id, name, icon, color, sort) values
  ('semaine', 'Équipe de la semaine', 'people', '#111111', 1),
  ('joueur_mois', 'Joueur du mois', 'star', '#0B3A9E', 2),
  ('gardien_mois', 'Gardien du mois', 'hand-left', '#4A1D8F', 3),
  ('mvp_finale', 'MVP de la finale', 'trophy', '#8A1C1C', 4)
on conflict (id) do nothing;
create table if not exists public.special_cards (
  id uuid primary key default gen_random_uuid(),
  type_id text not null references public.card_types(id) on delete cascade,
  player_key text not null,
  player_name text not null,
  period text not null,
  rating int not null check (rating between 1 and 99),
  photo_url text,
  created_at timestamptz not null default now()
);
alter table public.card_types enable row level security;
alter table public.special_cards enable row level security;
create policy "membres lisent" on public.card_types for select using (public.is_member() or public.is_admin());
create policy "admin écrit" on public.card_types for all using (public.is_admin()) with check (public.is_admin());
create policy "membres lisent" on public.special_cards for select using (public.is_member() or public.is_admin());
create policy "admin écrit" on public.special_cards for all using (public.is_admin()) with check (public.is_admin());

-- Unes du Journal en PDF (importées par le président)
alter table public.articles add column if not exists pdf_url text;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('journal', 'journal', true, 52428800, array['application/pdf','image/jpeg'])
on conflict (id) do nothing;
create policy "admin envoie les unes" on storage.objects for insert to authenticated
  with check (bucket_id = 'journal' and public.is_admin());
create policy "admin supprime les unes" on storage.objects for delete to authenticated
  using (bucket_id = 'journal' and public.is_admin());

-- Format de chaque vidéo (largeur / hauteur), pour l'afficher à sa vraie taille
alter table public.articles add column if not exists video_ratio real;
-- Le fil accepte aussi des vidéos ; compétition de test (mode arbitre) jamais comptée
alter table public.photos add column if not exists media_type text not null default 'image' check (media_type in ('image', 'video'));
alter table public.photos add column if not exists video_ratio real;
update storage.buckets set file_size_limit = 52428800,
  allowed_mime_types = array['image/jpeg','image/png','image/heic','image/webp','video/mp4','video/quicktime']
  where id = 'photos';
alter table public.tournaments add column if not exists test boolean not null default false;
-- Les unes en PDF sont aussi gardées en images (une par page), pour s'ouvrir page après page
update storage.buckets set allowed_mime_types = array['application/pdf','image/jpeg'] where id = 'journal';

-- =====================================================================
--  Pronos FIFAC : paris créés par le président (équipe de la semaine,
--  joueur du mois, Ballon d'Or, vainqueur d'un tournoi…). Un pari validé
--  ne se change plus (ni les pronos de score).
-- =====================================================================
create table if not exists public.bets (
  id uuid primary key default gen_random_uuid(),
  category text not null,
  kind text not null check (kind in ('players','team','choice')),
  title text not null check (char_length(title) between 2 and 120),
  pick_count int not null default 1 check (pick_count between 1 and 20),
  points int not null default 1 check (points between 1 and 100),
  options text[],
  closes_at timestamptz,
  status text not null default 'ouvert' check (status in ('ouvert','regle')),
  answer text[],
  tournament_id uuid references public.tournaments(id) on delete set null,
  created_at timestamptz not null default now()
);
create table if not exists public.bet_entries (
  id uuid primary key default gen_random_uuid(),
  bet_id uuid not null references public.bets(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  picks text[] not null,
  created_at timestamptz not null default now(),
  unique (bet_id, user_id)
);
alter table public.bets enable row level security;
alter table public.bet_entries enable row level security;

create or replace function public.bet_open(b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.bets where id = b and status = 'ouvert' and (closes_at is null or closes_at > now()));
$$;

create policy "lecture des paris" on public.bets for select using (true);
create policy "président crée les paris" on public.bets for insert with check (public.is_admin());
create policy "président règle les paris" on public.bets for update using (public.is_admin());
create policy "président supprime les paris" on public.bets for delete using (public.is_admin());

-- Son propre pari à tout moment ; ceux des autres une fois les paris fermés. Pas de modification.
create policy "voir les paris" on public.bet_entries for select
  using (user_id = auth.uid() or not public.bet_open(bet_id) or public.is_admin());
create policy "parier" on public.bet_entries for insert
  with check (user_id = auth.uid() and public.bet_open(bet_id));
create policy "président retire un pari" on public.bet_entries for delete using (public.is_admin());

-- Un prono de score validé ne se change plus
drop policy if exists "changer son prono" on public.predictions;
-- Points propres à chaque joueur / choix (le président fixe la « cote »), gardés au moment du pari
alter table public.bets add column if not exists odds jsonb;
alter table public.bet_entries add column if not exists pick_points int[];
-- Équipe de la semaine : pari rattaché à un five (seuls ses inscrits sont proposés)
alter table public.bets add column if not exists five_id uuid references public.fives(id) on delete set null;
-- Feuille de match de l'arbitre : chrono, buts contre son camp et cartons
alter table public.matches add column if not exists duration_min int;
alter table public.matches add column if not exists clock_started_at timestamptz;
alter table public.matches add column if not exists clock_elapsed_ms bigint;
alter table public.matches add column if not exists own_goals jsonb;
alter table public.matches add column if not exists cards jsonb;

-- Inscriptions aux tournois : une seule par compte ; le président peut en ajouter à la main
alter table public.registrations add column if not exists user_id uuid references public.profiles(id) on delete set null;
alter table public.registrations add column if not exists manual boolean not null default false;
create unique index if not exists registrations_un_par_compte on public.registrations (tournament_id, user_id) where user_id is not null;
drop policy if exists "s'inscrire" on public.registrations;
create policy "s'inscrire" on public.registrations for insert with check (
  (user_id = auth.uid() and exists (select 1 from public.tournaments t where t.id = tournament_id and t.registrations_open))
  or public.is_admin()
);
create policy "voir sa propre inscription" on public.registrations for select using (user_id = auth.uid());
create policy "admin modifie inscriptions" on public.registrations for update using (public.is_admin());

-- Fives : inscrits ajoutés à la main par le président (avec ou sans compte)
alter table public.five_signups alter column user_id drop not null;
alter table public.five_signups add column if not exists guest_name text;
create policy "président inscrit à la main" on public.five_signups for insert with check (public.is_admin());
-- Chacun voit si son inscription à un five est payée (pour lui reproposer de payer)
create policy "voir son paiement" on public.five_payments for select using (
  exists (select 1 from public.five_signups s where s.id = five_payments.id and s.user_id = auth.uid())
);

-- =====================================================================
--  SÉCURITÉ : les règles importantes sont vérifiées par le serveur,
--  pas seulement par l'appli (une appli modifiée ne peut pas les contourner).
-- =====================================================================

-- Règles de la communauté : acceptées avant de pouvoir publier ou commenter
alter table public.profiles add column if not exists rules_accepted_at timestamptz;
create or replace function public.rules_ok() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and rules_accepted_at is not null);
$$;
create or replace function public.guard_rules() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not public.rules_ok() and not public.is_admin() then
    raise exception 'Accepte les règles de la communauté avant de publier.';
  end if;
  return new;
end $$;
drop trigger if exists trg_rules_photos on public.photos;
create trigger trg_rules_photos before insert on public.photos for each row execute function public.guard_rules();
drop trigger if exists trg_rules_photo_comments on public.photo_comments;
create trigger trg_rules_photo_comments before insert on public.photo_comments for each row execute function public.guard_rules();
drop trigger if exists trg_rules_article_comments on public.article_comments;
create trigger trg_rules_article_comments before insert on public.article_comments for each row execute function public.guard_rules();

-- Paris : bon nombre de choix, réponses qui existent, et points calculés par le serveur (jamais envoyés par l'appli)
create or replace function public.guard_bet_entry() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  b public.bets;
  pts int[] := '{}';
  p text;
begin
  select * into b from public.bets where id = new.bet_id;
  if b.id is null then raise exception 'Pari introuvable.'; end if;
  if b.status <> 'ouvert' or (b.closes_at is not null and b.closes_at <= now()) then raise exception 'Les paris sont fermés.'; end if;
  if new.user_id is distinct from auth.uid() then raise exception 'Pari refusé.'; end if;
  if coalesce(array_length(new.picks, 1), 0) <> b.pick_count
     or (select count(distinct x) from unnest(new.picks) x) <> b.pick_count then
    raise exception 'Nombre de choix incorrect.';
  end if;
  if b.kind <> 'players' and not (new.picks <@ coalesce(b.options, '{}')) then raise exception 'Choix inconnu.'; end if;
  foreach p in array new.picks loop
    pts := pts || coalesce((b.odds ->> p)::int, b.points);
  end loop;
  new.pick_points := pts;
  new.created_at := now();
  return new;
end $$;
drop trigger if exists trg_bet_entry on public.bet_entries;
create trigger trg_bet_entry before insert on public.bet_entries for each row execute function public.guard_bet_entry();

-- Pronos de score : le serveur fixe l'heure (pas de prono antidaté)
create or replace function public.guard_prediction() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.user_id := auth.uid();
  new.created_at := now();
  return new;
end $$;
drop trigger if exists trg_prediction on public.predictions;
create trigger trg_prediction before insert on public.predictions for each row execute function public.guard_prediction();

-- Inscriptions aux tournois : un membre ne peut ni se déclarer payé, ni passer pour une inscription
-- du président, ni inscrire deux fois le même nom
create or replace function public.guard_registration() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then
    new.paid := false;
    new.manual := false;
    new.user_id := auth.uid();
  end if;
  if exists (
    select 1 from public.registrations r
    where r.tournament_id = new.tournament_id and public.pseudo_key(r.full_name) = public.pseudo_key(new.full_name)
  ) then
    raise exception 'Ce nom est déjà inscrit à ce tournoi.';
  end if;
  return new;
end $$;
drop trigger if exists trg_registration on public.registrations;
create trigger trg_registration before insert on public.registrations for each row execute function public.guard_registration();

-- Fives : seul le président ajoute quelqu'un sans compte
create or replace function public.guard_five_signup() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then
    new.guest_name := null;
    new.user_id := auth.uid();
  end if;
  return new;
end $$;
drop trigger if exists trg_five_signup on public.five_signups;
create trigger trg_five_signup before insert on public.five_signups for each row execute function public.guard_five_signup();

-- Arbitres : ils tiennent la feuille (score, chrono, buts, cartons) mais ne changent ni les équipes ni la compétition
create or replace function public.guard_referee_match() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.is_admin() then return new; end if;
  if new.tournament_id is distinct from old.tournament_id
     or new.home_team_id is distinct from old.home_team_id
     or new.away_team_id is distinct from old.away_team_id
     or new.stage is distinct from old.stage then
    raise exception 'Seule la FIFAC peut changer les équipes ou la compétition d''un match.';
  end if;
  return new;
end $$;
drop trigger if exists trg_referee_match on public.matches;
create trigger trg_referee_match before update on public.matches for each row execute function public.guard_referee_match();

-- Profils : personne ne se donne lui-même la date d'acceptation d'un autre ou ne touche au compte d'un autre
-- (déjà : « modifier son profil » limité à son propre compte). Les droits de président sont dans « admins »,
-- que seul un président peut remplir.

-- =====================================================================
--  Vidéos : image d'aperçu (la vidéo n'est chargée qu'au toucher)
-- =====================================================================
alter table public.photos add column if not exists poster_url text;
alter table public.articles add column if not exists poster_url text;

-- =====================================================================
--  Rapports de bugs envoyés par l'appli (lus par le président)
-- =====================================================================
create table if not exists public.app_errors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid default auth.uid() references auth.users(id) on delete set null,
  message text not null check (char_length(message) <= 500),
  stack text check (stack is null or char_length(stack) <= 4000),
  screen text check (screen is null or char_length(screen) <= 200),
  platform text check (platform is null or char_length(platform) <= 60),
  app_version text check (app_version is null or char_length(app_version) <= 20),
  fatal boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.app_errors enable row level security;
-- Un membre connecté envoie ses propres rapports ; seul le président les lit et les efface
create policy "envoyer un rapport" on public.app_errors for insert to authenticated
  with check (user_id = auth.uid());
create policy "président lit les rapports" on public.app_errors for select using (public.is_admin());
create policy "président efface les rapports" on public.app_errors for delete using (public.is_admin());

-- =====================================================================
--  Ligues Manager : suppression seulement pendant le mercato (sauf président)
-- =====================================================================
drop policy if exists "le créateur supprime" on public.manager_leagues;
create policy "le créateur supprime" on public.manager_leagues for delete
  using ((created_by = auth.uid() and status = 'mercato') or public.is_admin());

-- =====================================================================
--  Président de la FIFAC : son pseudo s'affiche en or dans l'appli
-- =====================================================================
create table if not exists public.president (
  id int primary key default 1 check (id = 1),
  profile_id uuid references public.profiles(id) on delete set null
);
insert into public.president (id) values (1) on conflict do nothing;
alter table public.president enable row level security;
create policy "les membres voient le président" on public.president for select using (public.is_member());
create policy "un admin nomme le président" on public.president for all using (public.is_admin()) with check (public.is_admin());

-- =====================================================================
--  Convocations d'une sélection (Euro 2027…) : n°1, n°2… jusqu'à la liste finale
-- =====================================================================
create table if not exists public.callups (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  number int not null check (number > 0),
  final boolean not null default false,
  event_date timestamptz,
  location text check (location is null or char_length(location) <= 120),
  message text check (message is null or char_length(message) <= 1000),
  published_at timestamptz not null default now(),
  unique (tournament_id, number)
);
create table if not exists public.callup_players (
  id uuid primary key default gen_random_uuid(),
  callup_id uuid not null references public.callups(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 80),
  profile_id uuid references public.profiles(id) on delete set null,
  role text not null default 'liste' check (role in ('liste','equipe_b','reserviste')), -- liste = équipe A (ou convoqués s'il n'y a qu'une équipe)
  position int not null default 0
);
alter table public.callups enable row level security;
alter table public.callup_players enable row level security;
create policy "les membres voient les convocations" on public.callups for select using (public.is_member());
create policy "le président convoque" on public.callups for all using (public.is_admin()) with check (public.is_admin());
create policy "les membres voient les convoqués" on public.callup_players for select using (public.is_member());
create policy "le président choisit les convoqués" on public.callup_players for all using (public.is_admin()) with check (public.is_admin());

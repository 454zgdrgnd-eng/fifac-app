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

-- =====================================================================
--  NOTIFICATIONS v2 : textes hype, notifications personnelles,
--  plus rien pendant les matchs (seulement le vainqueur à la fin), Coupe Test jamais annoncée
-- =====================================================================

-- Envoi à des membres précis (convoqués, joueur du mois, auteur d'une photo…)
create or replace function public.send_push_to(users uuid[], title text, body text, data jsonb default '{}') returns void
language plpgsql security definer set search_path = public as $$
declare batch jsonb;
begin
  if users is null or coalesce(array_length(users, 1), 0) = 0 then return; end if;
  for batch in
    select jsonb_agg(jsonb_build_object('to', token, 'title', title, 'body', body, 'sound', 'default', 'data', data))
    from (select token, (row_number() over () - 1) / 100 as g from public.push_tokens where user_id = any(users)) t group by g
  loop
    perform net.http_post(
      url := 'https://exp.host/--/api/v2/push/send',
      body := batch,
      headers := '{"Content-Type":"application/json"}'::jsonb
    );
  end loop;
end $$;
revoke all on function public.send_push_to(uuid[], text, text, jsonb) from public, anon, authenticated;

-- Le président envoie à des membres précis (ex. : « Le président t'a convoqué »)
create or replace function public.notify_users(users uuid[], title text, body text, url text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'réservé aux admins'; end if;
  perform public.send_push_to(users, title, body, jsonb_build_object('url', url));
end $$;
grant execute on function public.notify_users(uuid[], text, text, text) to authenticated;

-- Jour et heure à la française (« SAMEDI 18H », « 20 FÉVRIER »), à l'heure de Paris
create or replace function public.fr_day_hour(d timestamptz) returns text
language sql immutable set search_path = public as $$
  select (array['LUNDI','MARDI','MERCREDI','JEUDI','VENDREDI','SAMEDI','DIMANCHE'])[extract(isodow from d at time zone 'Europe/Paris')::int]
    || ' ' || extract(hour from d at time zone 'Europe/Paris')::int || 'H'
    || case when extract(minute from d at time zone 'Europe/Paris')::int > 0
            then lpad(extract(minute from d at time zone 'Europe/Paris')::int::text, 2, '0') else '' end;
$$;
create or replace function public.fr_hour(d timestamptz) returns text
language sql immutable set search_path = public as $$
  select extract(hour from d at time zone 'Europe/Paris')::int || 'h'
    || case when extract(minute from d at time zone 'Europe/Paris')::int > 0
            then lpad(extract(minute from d at time zone 'Europe/Paris')::int::text, 2, '0') else '' end;
$$;
create or replace function public.fr_month(m text) returns text -- 'AAAA-MM' → 'DÉCEMBRE'
language sql immutable set search_path = public as $$
  select (array['JANVIER','FÉVRIER','MARS','AVRIL','MAI','JUIN','JUILLET','AOÛT','SEPTEMBRE','OCTOBRE','NOVEMBRE','DÉCEMBRE'])[split_part(m, '-', 2)::int];
$$;
-- Prénom d'un membre (sinon son pseudo)
create or replace function public.first_name_of(u uuid) returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select nullif(trim(first_name), '') from public.profile_identities where id = u),
                  (select pseudo from public.profiles where id = u), 'Quelqu''un');
$$;

-- 1. Plus de notification pendant les matchs
drop trigger if exists match_live on public.matches;

-- 2. Le vainqueur, à la fin de la compétition : « ET LES CHAMPIONS DU MONDE SONT… »
create or replace function public.trg_champion() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  winner uuid := new.winner_team_id;
  team text;
  f public.matches;
  hp int; ap int;
begin
  if coalesce(new.test, false) then return new; end if;
  -- À la fin de la compétition, ou quand le vainqueur est indiqué après coup
  if new.status <> 'termine' then return new; end if;
  if old.status = 'termine' and not (old.winner_team_id is null and new.winner_team_id is not null) then return new; end if;
  if winner is null then
    select * into f from public.matches m
      where m.tournament_id = new.id and m.status = 'termine' and m.stage ~* '^(grande\s+)?finale\M'
      order by m.kickoff desc nulls last limit 1;
    if f.id is not null then
      if f.home_score <> f.away_score then
        winner := case when f.home_score > f.away_score then f.home_team_id else f.away_team_id end;
      elsif f.penalties ~ '\d+\s*[–-]\s*\d+' then
        hp := substring(f.penalties from '(\d+)\s*[–-]')::int;
        ap := substring(f.penalties from '[–-]\s*(\d+)')::int;
        winner := case when hp > ap then f.home_team_id else f.away_team_id end;
      end if;
    end if;
  end if;
  select name into team from public.teams where id = winner;
  if team is null then return new; end if;
  if new.name ~* 'coupe du monde' then
    perform public.send_push('🏆 ET LES CHAMPIONS DU MONDE SONT…',
      upper(team) || ' ! 👑 Ils remportent la ' || coalesce(lower(new.edition) || ' de la ', '') || new.name || '. Revivez le sacre dans l''appli.',
      jsonb_build_object('url', '/tournoi/' || new.id));
  else
    perform public.send_push('🏆 ET LE VAINQUEUR ' || case when new.name ~* '^(8|huit)' then 'DU ' when new.name ~* '^[aeiouyéèh]' then 'DE L''' else 'DE LA ' end || upper(new.name) || ' EST…',
      upper(team) || ' ! 🔥 Le trophée est pour eux. Revivez la finale dans l''appli.',
      jsonb_build_object('url', '/tournoi/' || new.id));
  end if;
  return new;
end $$;
drop trigger if exists tournament_champion on public.tournaments;
create trigger tournament_champion after update on public.tournaments for each row execute function public.trg_champion();

-- 3. Inscriptions ouvertes
create or replace function public.trg_registrations() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(new.test, false) then return new; end if;
  if new.registrations_open and (tg_op = 'INSERT' or not coalesce(old.registrations_open, false)) then
    perform public.send_push('🚨 INSCRIPTIONS OUVERTES : ' || upper(new.name),
      'Places limitées. Inscris-toi avant qu''il soit trop tard 🔥',
      jsonb_build_object('url', '/inscription'));
  end if;
  return new;
end $$;

-- 4. Nouveau five
create or replace function public.trg_five() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.send_push('⚽ NOUVEAU FIVE · ' || public.fr_day_hour(new.date),
    coalesce(new.location, 'Five') || '. Les premiers inscrits jouent, les autres regardent ⏱️',
    jsonb_build_object('url', '/five/' || new.id));
  return new;
end $$;

-- 5. TOTW : seulement l'annonce pour tous (chacun découvre dans l'appli s'il en fait partie)
create or replace function public.trg_weekly() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.send_push('⭐ TOTW : VOICI L''ÉQUIPE DE LA SEMAINE',
    'Les 6 meilleurs du five sont connus, remplaçant compris. T''en fais partie ? 👀',
    jsonb_build_object('url', '/equipe-semaine'));
  return new;
end $$;

-- 6. Joueur et gardien du mois
create or replace function public.trg_monthly() returns trigger
language plpgsql security definer set search_path = public as $$
declare mois text := public.fr_month(new.month);
begin
  if new.category = 'joueur' then
    perform public.send_push('👑 LE ROI DE ' || mois || ' EST…',
      upper(new.name) || ' ! Joueur du mois FIFAC. Sa carte spéciale vient de tomber 🔥', jsonb_build_object('url', '/joueurs-du-mois'));
    if new.profile_id is not null then
      perform public.send_push_to(array[new.profile_id], '👑 T''ES LE JOUEUR DU MOIS !',
        initcap(lower(mois)) || ' t''appartient. Ta carte spéciale t''attend, savoure 🏆', jsonb_build_object('url', '/joueurs-du-mois'));
    end if;
  else
    perform public.send_push('🧤 LE MUR DE ' || mois || ' EST…',
      upper(new.name) || ' ! Gardien du mois FIFAC. Personne n''est passé 🧱', jsonb_build_object('url', '/joueurs-du-mois'));
    if new.profile_id is not null then
      perform public.send_push_to(array[new.profile_id], '🧤 T''ES LE GARDIEN DU MOIS !',
        'Un vrai mur en ' || lower(mois) || '. Ta carte spéciale t''attend 🧱', jsonb_build_object('url', '/joueurs-du-mois'));
    end if;
  end if;
  return new;
end $$;

-- 7. Place libérée dans un five : le premier de la liste d'attente passe dans le five
create or replace function public.trg_five_spot() returns trigger
language plpgsql security definer set search_path = public as $$
declare cap int; f public.fives; promoted uuid;
begin
  select * into f from public.fives where id = old.five_id;
  if f.id is null or f.date < now() then return old; end if;
  cap := f.capacity;
  -- Le joueur qui part était dans le five (pas en liste d'attente) ?
  if (select count(*) from public.five_signups s where s.five_id = old.five_id and s.created_at < old.created_at) >= cap then
    return old;
  end if;
  select s.user_id into promoted from public.five_signups s where s.five_id = old.five_id
    order by s.created_at offset cap - 1 limit 1;
  if promoted is not null then
    perform public.send_push_to(array[promoted], '🎉 UNE PLACE S''EST LIBÉRÉE !',
      'Tu sors de la liste d''attente : t''es dans le five de ' || lower(public.fr_day_hour(f.date)) || '. Ramène tes crampons ⚽',
      jsonb_build_object('url', '/five/' || f.id));
  end if;
  return old;
end $$;
drop trigger if exists five_spot_freed on public.five_signups;
create trigger five_spot_freed after delete on public.five_signups for each row execute function public.trg_five_spot();

-- 8. Paiement validé (tournoi ou five)
create or replace function public.trg_reg_paid() returns trigger
language plpgsql security definer set search_path = public as $$
declare tname text;
begin
  if new.paid and not coalesce(old.paid, false) and new.user_id is not null then
    select name into tname from public.tournaments where id = new.tournament_id;
    perform public.send_push_to(array[new.user_id], '✅ PAIEMENT REÇU, T''ES DEDANS',
      'Ton inscription à la ' || coalesce(tname, 'compétition') || ' est validée. Plus qu''à briller 🔥',
      jsonb_build_object('url', '/inscription'));
  end if;
  return new;
end $$;
drop trigger if exists registration_paid on public.registrations;
create trigger registration_paid after update on public.registrations for each row execute function public.trg_reg_paid();

create or replace function public.trg_five_paid() returns trigger
language plpgsql security definer set search_path = public as $$
declare s public.five_signups; f public.fives;
begin
  if new.paid and (tg_op = 'INSERT' or not coalesce(old.paid, false)) then
    select * into s from public.five_signups where id = new.id;
    select * into f from public.fives where id = s.five_id;
    if s.user_id is not null then
      perform public.send_push_to(array[s.user_id], '✅ PAIEMENT REÇU, T''ES DEDANS',
        'Ta place au five de ' || lower(public.fr_day_hour(f.date)) || ' est validée. Plus qu''à briller 🔥',
        jsonb_build_object('url', '/five/' || f.id));
    end if;
  end if;
  return new;
end $$;
drop trigger if exists five_paid on public.five_payments;
create trigger five_paid after insert or update on public.five_payments for each row execute function public.trg_five_paid();

-- 9. Journal et Temps forts
create or replace function public.trg_article() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.category = 'fsf' then
    perform public.send_push('🎬 CE MOMENT-LÀ… T''AS VU ?', new.title, jsonb_build_object('url', '/article/' || new.id));
  else
    perform public.send_push('📰 EXTRA ! EXTRA ! LE JOURNAL FIFAC EST SORTI', new.title, jsonb_build_object('url', '/article/' || new.id));
  end if;
  return new;
end $$;
drop trigger if exists article_published on public.articles;
create trigger article_published after insert on public.articles for each row execute function public.trg_article();

-- 10. Commentaires et identifications (@)
create or replace function public.mentioned_in(body text, author uuid) returns uuid[]
language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(distinct p.id), '{}')
  from public.profiles p left join public.profile_identities i on i.id = p.id
  where p.id <> author
    and (position('@' || lower(p.pseudo) in lower(body)) > 0
         or (i.id is not null and position('@' || lower(trim(i.first_name || ' ' || i.last_name)) in lower(body)) > 0));
$$;

create or replace function public.trg_photo_comment() returns trigger
language plpgsql security definer set search_path = public as $$
declare owner uuid; who text := public.first_name_of(new.user_id); tagged uuid[] := public.mentioned_in(new.body, new.user_id);
begin
  select user_id into owner from public.photos where id = new.photo_id;
  if owner is not null and owner <> new.user_id and not owner = any(tagged) then
    perform public.send_push_to(array[owner], '💬 ' || who || ' a réagi à ta photo', '« ' || left(new.body, 120) || ' »',
      jsonb_build_object('url', '/photo/' || new.photo_id));
  end if;
  perform public.send_push_to(tagged, '📢 ' || who || ' parle de toi', '« ' || left(new.body, 120) || ' »',
    jsonb_build_object('url', '/photo/' || new.photo_id));
  return new;
end $$;
drop trigger if exists photo_commented on public.photo_comments;
create trigger photo_commented after insert on public.photo_comments for each row execute function public.trg_photo_comment();

create or replace function public.trg_article_comment() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.send_push_to(public.mentioned_in(new.body, new.user_id), '📢 ' || public.first_name_of(new.user_id) || ' parle de toi',
    '« ' || left(new.body, 120) || ' »', jsonb_build_object('url', '/article/' || new.article_id));
  return new;
end $$;
drop trigger if exists article_commented on public.article_comments;
create trigger article_commented after insert on public.article_comments for each row execute function public.trg_article_comment();

-- 11. Pronos : nouveau pari pour tous, puis « BIEN VU ! » à ceux qui ont trouvé
create or replace function public.trg_bet_new() returns trigger
language plpgsql security definer set search_path = public as $$
declare top int := new.points;
begin
  select greatest(new.points, coalesce(max(v::int), 0)) into top from jsonb_each_text(coalesce(new.odds, '{}'::jsonb)) as o(k, v);
  perform public.send_push('🎯 NOUVEAU PRONO : ' || upper(new.title),
    'Jusqu''à ' || (top * new.pick_count) || ' points en jeu. Fais ton choix avant qu''il soit trop tard ⏳',
    jsonb_build_object('url', '/jeux/pari/' || new.id));
  return new;
end $$;
drop trigger if exists bet_created on public.bets;
create trigger bet_created after insert on public.bets for each row execute function public.trg_bet_new();

create or replace function public.trg_bet_settled() returns trigger
language plpgsql security definer set search_path = public as $$
declare e record; pts int;
begin
  if new.status <> 'regle' or old.status = 'regle' or new.answer is null then return new; end if;
  for e in select * from public.bet_entries where bet_id = new.id loop
    select coalesce(sum(coalesce((e.pick_points)[i], new.points)), 0) into pts
      from generate_subscripts(e.picks, 1) as i
      where public.pseudo_key((e.picks)[i]) in (select public.pseudo_key(a) from unnest(new.answer) a);
    if pts > 0 then
      perform public.send_push_to(array[e.user_id], '🎯 BIEN VU ! +' || pts || ' POINT' || case when pts > 1 then 'S' else '' end,
        'Ton prono était le bon. Tu grimpes au classement 📈', jsonb_build_object('url', '/jeux/pronos'));
    end if;
  end loop;
  return new;
end $$;
drop trigger if exists bet_settled on public.bets;
create trigger bet_settled after update on public.bets for each row execute function public.trg_bet_settled();

-- 12. Arbitre désigné
create or replace function public.trg_referee() returns trigger
language plpgsql security definer set search_path = public as $$
declare t public.tournaments;
begin
  select * into t from public.tournaments where id = new.tournament_id;
  if coalesce(t.test, false) then return new; end if;
  perform public.send_push_to(array[new.profile_id], '🦺 LE SIFFLET EST À TOI',
    'Tu es arbitre de la ' || t.name || '. La feuille de match t''attend dans l''appli.', jsonb_build_object('url', '/arbitre'));
  return new;
end $$;
drop trigger if exists referee_named on public.tournament_referees;
create trigger referee_named after insert on public.tournament_referees for each row execute function public.trg_referee();

-- 13. Fin d'une ligue Manager : le créateur la clôt, tous les managers apprennent le champion
create or replace function public.finish_league(league uuid, champion text) returns void
language plpgsql security definer set search_path = public as $$
declare l public.manager_leagues;
begin
  select * into l from public.manager_leagues where id = league;
  if l.id is null or l.created_by <> auth.uid() or l.status = 'termine' then return; end if;
  update public.manager_leagues set status = 'termine' where id = league;
  perform public.send_push_to(array(select user_id from public.manager_members where league_id = league),
    '🏆 ET LE CHAMPION DE LA LIGUE EST…', upper(champion) || ' ! La saison « ' || l.name || ' » est terminée 🏆',
    jsonb_build_object('url', '/jeux/manager/' || league));
end $$;
grant execute on function public.finish_league(uuid, text) to authenticated;

-- 14. Rappel la veille (fives et tournois), envoyé chaque soir à 19h par une tâche programmée
create or replace function public.remind_tomorrow() returns void
language plpgsql security definer set search_path = public as $$
declare f record; t record; tomorrow date := (now() at time zone 'Europe/Paris')::date + 1;
begin
  for f in select * from public.fives where (date at time zone 'Europe/Paris')::date = tomorrow loop
    perform public.send_push_to(
      array(select s.user_id from public.five_signups s where s.five_id = f.id order by s.created_at limit f.capacity),
      '⏰ DEMAIN, ON JOUE',
      coalesce(f.location, 'Five') || ' à ' || public.fr_hour(f.date) || '. Dors bien, mange bien, viens gagner 😤',
      jsonb_build_object('url', '/five/' || f.id));
  end loop;
  for t in select * from public.tournaments where not coalesce(test, false) and date is not null
           and (date at time zone 'Europe/Paris')::date = tomorrow loop
    perform public.send_push_to(
      array(select r.user_id from public.registrations r where r.tournament_id = t.id and r.user_id is not null),
      '⏰ DEMAIN, ON JOUE',
      t.name || coalesce(' · ' || t.location, '') || '. Dors bien, mange bien, viens gagner 😤',
      jsonb_build_object('url', '/tournoi/' || t.id));
  end loop;
end $$;
revoke all on function public.remind_tomorrow() from public, anon, authenticated;

-- Tâche programmée (pg_cron, à activer dans Supabase : Database → Extensions → pg_cron) : tous les jours à 18h UTC (19h ou 20h à Paris)
do $$
begin
  create extension if not exists pg_cron;
  perform cron.schedule('fifac-rappels', '0 18 * * *', 'select public.remind_tomorrow()');
exception when others then
  raise notice 'pg_cron indisponible : active-le dans Supabase puis relance ce bloc pour les rappels de la veille';
end $$;

-- =====================================================================
--  Sélections, places limitées, fives payés, admins visibles (16 déc. 2026)
-- =====================================================================

-- Compétition « Sélection FIFAC » (Euro 2027…) : la seule où le président publie des convocations
alter table public.tournaments add column if not exists selection boolean not null default false;
update public.tournaments set selection = true where name ~* '(^|\s)euro(\s|$)|s[ée]lection' and not selection;

-- Places limitées sur une compétition (vide = illimité). Au-delà : liste d'attente.
alter table public.tournaments add column if not exists capacity int check (capacity is null or capacity between 1 and 500);

-- Membres : nombre d'inscrits et place dans la liste (sans voir les noms, téléphones ni paiements)
create or replace function public.registration_spots()
returns table (tournament_id uuid, total int, my_rank int)
language sql stable security definer set search_path = public as $$
  select r.tournament_id, count(*)::int,
         max(case when r.user_id = auth.uid() then r.rk end)::int
  from (select tournament_id, user_id, row_number() over (partition by tournament_id order by created_at, id) as rk
        from public.registrations) r
  join public.tournaments t on t.id = r.tournament_id
  where (public.is_member() or public.is_admin()) and t.status <> 'termine'
  group by r.tournament_id
$$;
grant execute on function public.registration_spots() to authenticated;

-- Le président retire un inscrit : le premier de la liste d'attente prend sa place et il est prévenu
create or replace function public.trg_reg_spot() returns trigger
language plpgsql security definer set search_path = public as $$
declare t public.tournaments; before_me int; promoted uuid;
begin
  select * into t from public.tournaments where id = old.tournament_id;
  if t.id is null or t.capacity is null or t.status = 'termine' or coalesce(t.test, false) then return old; end if;
  select count(*) into before_me from public.registrations r
    where r.tournament_id = old.tournament_id and (r.created_at, r.id) < (old.created_at, old.id);
  if before_me >= t.capacity then return old; end if; -- il était lui-même en liste d'attente
  select r.user_id into promoted from public.registrations r where r.tournament_id = old.tournament_id
    order by r.created_at, r.id offset t.capacity - 1 limit 1;
  if promoted is not null then
    perform public.send_push_to(array[promoted], '🎉 UNE PLACE S''EST LIBÉRÉE !',
      'Tu sors de la liste d''attente : t''es inscrit à la ' || t.name || '. Plus qu''à briller 🔥',
      jsonb_build_object('url', '/inscription'));
  end if;
  return old;
end $$;
drop trigger if exists registration_spot_freed on public.registrations;
create trigger registration_spot_freed after delete on public.registrations for each row execute function public.trg_reg_spot();

-- Rappel de la veille : seulement ceux qui ont une place (pas la liste d'attente)
create or replace function public.remind_tomorrow() returns void
language plpgsql security definer set search_path = public as $$
declare f record; t record; tomorrow date := (now() at time zone 'Europe/Paris')::date + 1;
begin
  for f in select * from public.fives where (date at time zone 'Europe/Paris')::date = tomorrow loop
    perform public.send_push_to(
      array(select s.user_id from public.five_signups s where s.five_id = f.id order by s.created_at limit f.capacity),
      '⏰ DEMAIN, ON JOUE',
      coalesce(f.location, 'Five') || ' à ' || public.fr_hour(f.date) || '. Dors bien, mange bien, viens gagner 😤',
      jsonb_build_object('url', '/five/' || f.id));
  end loop;
  for t in select * from public.tournaments where not coalesce(test, false) and date is not null
           and (date at time zone 'Europe/Paris')::date = tomorrow loop
    perform public.send_push_to(
      array(select x.user_id from (select r.user_id from public.registrations r where r.tournament_id = t.id
                                   order by r.created_at, r.id limit coalesce(t.capacity, 100000)) x where x.user_id is not null),
      '⏰ DEMAIN, ON JOUE',
      t.name || coalesce(' · ' || t.location, '') || '. Dors bien, mange bien, viens gagner 😤',
      jsonb_build_object('url', '/tournoi/' || t.id));
  end loop;
end $$;
revoke all on function public.remind_tomorrow() from public, anon, authenticated;

-- Five payé : le joueur ne peut plus se retirer seul (il prévient le président)
create or replace function public.five_signup_paid(sid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select paid from public.five_payments where id = sid), false);
$$;
drop policy if exists "se désinscrire" on public.five_signups;
create policy "se désinscrire" on public.five_signups for delete using (
  public.is_admin() or (user_id = auth.uid() and not public.five_signup_paid(id))
);

-- Qui est admin (pour afficher 🪖 à côté de leur nom) : seulement les identifiants
create or replace function public.admin_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select id from public.admins where public.is_member() or public.is_admin()
$$;
grant execute on function public.admin_ids() to authenticated;

-- =====================================================================
--  Rôles : le Président 👑 a tous les droits ; les admins 🪖 l'aident
--  seulement sur le fil (modération, signalements), les Temps forts et les notes du five
-- =====================================================================

-- Admin 🪖 (ou Président) : tout compte de la table admins
create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where id = auth.uid());
$$;
-- is_admin() = le Président (tant qu'aucun président n'est désigné : tout admin, pour démarrer)
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where id = auth.uid())
     and (exists (select 1 from public.president where profile_id = auth.uid())
          or not exists (select 1 from public.president where profile_id is not null));
$$;
create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members where id = auth.uid()) or public.is_staff();
$$;

-- Le fil : supprimer photos, vidéos et commentaires, traiter les signalements
drop policy if exists "auteur ou admin supprime" on public.photos;
create policy "auteur ou admin supprime" on public.photos for delete using (user_id = auth.uid() or public.is_staff());
drop policy if exists "auteur ou admin supprime" on public.photo_comments;
create policy "auteur ou admin supprime" on public.photo_comments for delete using (user_id = auth.uid() or public.is_staff());
drop policy if exists "admin lit les signalements" on public.photo_reports;
create policy "admin lit les signalements" on public.photo_reports for select using (public.is_staff());
drop policy if exists "admin traite les signalements" on public.photo_reports;
create policy "admin traite les signalements" on public.photo_reports for delete using (public.is_staff());
drop policy if exists "supprimer" on public.article_comments;
create policy "supprimer" on public.article_comments for delete using (user_id = auth.uid() or public.is_staff());
drop policy if exists "admin lit" on public.comment_reports;
create policy "admin lit" on public.comment_reports for select using (public.is_staff());
drop policy if exists "admin traite" on public.comment_reports;
create policy "admin traite" on public.comment_reports for delete using (public.is_staff());
drop policy if exists "joueur ou admin supprime une photo" on storage.objects;
create policy "joueur ou admin supprime une photo" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_staff()));

-- Temps forts : les admins publient et suppriment (le Journal reste au Président)
create policy "admins temps forts" on public.articles for all
  using (public.is_staff() and category = 'fsf') with check (public.is_staff() and category = 'fsf');
drop policy if exists "admin envoie des vidéos" on storage.objects;
create policy "admin envoie des vidéos" on storage.objects for insert to authenticated
  with check (bucket_id = 'videos' and public.is_staff());
drop policy if exists "admin supprime des vidéos" on storage.objects;
create policy "admin supprime des vidéos" on storage.objects for delete to authenticated
  using (bucket_id = 'videos' and public.is_staff());

-- Notes sur 10 du five
drop policy if exists "admin note" on public.five_ratings;
create policy "admin note" on public.five_ratings for all using (public.is_staff()) with check (public.is_staff());

-- Les admins voient les prénoms et noms (pour noter, modérer), pas les téléphones
drop policy if exists "voir son nom" on public.profile_identities;
create policy "voir son nom" on public.profile_identities for select using (id = auth.uid() or public.is_staff());

-- Qui est admin : seuls les membres le voient (🪖 à côté du nom)
create or replace function public.admin_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select id from public.admins where public.is_member()
$$;

-- =====================================================================
--  Téléphone : obligatoire, visible seulement par le membre et le Président
-- =====================================================================
create table if not exists public.profile_phones (
  id uuid primary key references public.profiles(id) on delete cascade,
  phone text not null check (char_length(phone) between 8 and 25),
  updated_at timestamptz not null default now()
);
alter table public.profile_phones enable row level security;
drop policy if exists "voir son téléphone" on public.profile_phones;
create policy "voir son téléphone" on public.profile_phones for select using (id = auth.uid() or public.is_admin());
drop policy if exists "donner son téléphone" on public.profile_phones;
create policy "donner son téléphone" on public.profile_phones for insert with check (id = auth.uid() or public.is_admin());
drop policy if exists "changer son téléphone" on public.profile_phones;
create policy "changer son téléphone" on public.profile_phones for update using (id = auth.uid() or public.is_admin());

-- « Momo Farhat » s'appelle officiellement « Mohamed Farhat » (si des données existent déjà)
do $$
begin
  update public.players set name = 'Mohamed Farhat' where name = 'Momo Farhat';
  update public.season_awards set player_name = 'Mohamed Farhat' where player_name = 'Momo Farhat';
  update public.special_cards set player_name = 'Mohamed Farhat' where player_name = 'Momo Farhat';
  update public.registrations set full_name = 'Mohamed Farhat' where full_name = 'Momo Farhat';
exception when undefined_table or undefined_column then null;
end $$;

-- =====================================================================
--  Convocation à la une : adversaire et résultat du match (16 déc. 2026)
-- =====================================================================
alter table public.callups add column if not exists opponent text check (opponent is null or char_length(opponent) <= 80);
alter table public.callups add column if not exists our_score int check (our_score is null or our_score between 0 and 99);
alter table public.callups add column if not exists their_score int check (their_score is null or their_score between 0 and 99);
alter table public.callups add column if not exists result_at timestamptz; -- résultat publié : la convocation quitte l'Accueil
alter table public.callups add column if not exists scorers jsonb not null default '[]'; -- [{name, profile_id, goals}]
alter table public.callups add column if not exists motm_name text check (motm_name is null or char_length(motm_name) <= 80);
alter table public.callups add column if not exists motm_profile_id uuid references public.profiles(id) on delete set null;
alter table public.callups add column if not exists result_notified boolean not null default false;

-- Résultat publié : une notification pour tous, une seule fois (une correction ne renvoie rien)
create or replace function public.trg_callup_result() returns trigger
language plpgsql security definer set search_path = public as $$
declare t public.tournaments; vs text; title text; body text; motm text := '';
begin
  if new.result_at is null or new.result_notified or new.our_score is null or new.their_score is null then return new; end if;
  select * into t from public.tournaments where id = new.tournament_id;
  if coalesce(t.test, false) then return new; end if;
  new.result_notified := true;
  vs := upper(coalesce(nullif(trim(new.opponent), ''), 'ADVERSAIRE'));
  if new.motm_name is not null then motm := ' Homme du match : ' || new.motm_name || ' ⭐.'; end if;
  if new.our_score > new.their_score then
    title := '🔥 VICTOIRE ! FIFAC ' || new.our_score || ' – ' || new.their_score || ' ' || vs;
    body := 'La sélection a fait le taf.' || motm || ' Revivez le match dans l''appli 🏆';
  elsif new.our_score = new.their_score then
    title := '🤝 MATCH NUL : FIFAC ' || new.our_score || ' – ' || new.their_score || ' ' || vs;
    body := 'Un point de pris.' || motm || ' On remet ça au prochain 💪';
  else
    title := '😤 DÉFAITE : FIFAC ' || new.our_score || ' – ' || new.their_score || ' ' || vs;
    body := 'Ça pique.' || motm || ' On se relève et on revient plus forts 🔥';
  end if;
  perform public.send_push(title, body, jsonb_build_object('url', '/convocations/' || new.tournament_id));
  return new;
end $$;
drop trigger if exists callup_result on public.callups;
create trigger callup_result before update on public.callups for each row execute function public.trg_callup_result();

-- =====================================================================
--  8 contre 8 : match en deux mi-temps de 45 minutes (16 déc. 2026)
-- =====================================================================
alter table public.matches add column if not exists half smallint check (half is null or half in (1, 2)); -- null = match d'une traite

-- =====================================================================
--  Convocations : réponse des joueurs (définitive), motif privé, réservistes
-- =====================================================================
alter table public.callup_players add column if not exists response text check (response is null or response in ('oui', 'non'));
alter table public.callup_players add column if not exists responded_at timestamptz;

-- Motif d'un refus : seul le Président le lit
create table if not exists public.callup_reasons (
  id uuid primary key references public.callup_players(id) on delete cascade,
  reason text not null check (char_length(reason) <= 200)
);
alter table public.callup_reasons enable row level security;
drop policy if exists "président lit les motifs" on public.callup_reasons;
create policy "président lit les motifs" on public.callup_reasons for select using (public.is_admin());

-- Le joueur répond une seule fois (✅ ou ❌), tant que le résultat du match n'est pas publié
create or replace function public.respond_callup(player uuid, answer text, reason text default null) returns void
language plpgsql security definer set search_path = public as $$
declare p public.callup_players; c public.callups; t public.tournaments; pres uuid;
begin
  if answer not in ('oui', 'non') then raise exception 'Réponse invalide.'; end if;
  select * into p from public.callup_players where id = player;
  if p.id is null or p.profile_id is distinct from auth.uid() then raise exception 'Cette convocation ne te concerne pas.'; end if;
  if p.response is not null then raise exception 'Tu as déjà répondu : ta réponse est définitive.'; end if;
  select * into c from public.callups where id = p.callup_id;
  if c.result_at is not null then raise exception 'Le match a déjà eu lieu.'; end if;
  update public.callup_players set response = answer, responded_at = now() where id = player;
  if answer = 'non' then
    if nullif(trim(reason), '') is not null then
      insert into public.callup_reasons(id, reason) values (player, left(trim(reason), 200))
      on conflict (id) do update set reason = excluded.reason;
    end if;
    select * into t from public.tournaments where id = c.tournament_id;
    select profile_id into pres from public.president where id = 1;
    if pres is not null and not coalesce(t.test, false) then
      perform public.send_push_to(array[pres],
        '❌ ' || p.name || ' ne peut pas venir · ' || split_part(t.name, ' — ', 1),
        coalesce(nullif(trim(reason), ''), 'Pense à appeler un réserviste.'),
        jsonb_build_object('url', '/admin/convocations'));
    end if;
  end if;
end $$;
grant execute on function public.respond_callup(uuid, text, text) to authenticated;

-- Match de sélection en direct : le Président saisit le score, nos buteurs et nos cartons
alter table public.callups add column if not exists live_at timestamptz; -- coup d'envoi donné (score en direct sur l'Accueil)
alter table public.callups add column if not exists cards jsonb not null default '[]'; -- [{name, profile_id, color: 'jaune'|'rouge'}]

-- =====================================================================
--  Joueurs archivés : cachés de l'Espace président et des suggestions,
--  mais gardés dans tout l'historique (palmarès, Hall of Fame, classements)
-- =====================================================================
create table if not exists public.archived_players (
  id text primary key check (char_length(id) <= 120), -- id du compte, ou « n:nom » pour un joueur de l'historique
  archived_at timestamptz not null default now()
);
alter table public.archived_players enable row level security;
drop policy if exists "président gère les archives" on public.archived_players;
create policy "président gère les archives" on public.archived_players for all using (public.is_admin()) with check (public.is_admin());

-- =====================================================================
--  Mise à jour du 17 décembre 2026
-- =====================================================================
-- « Sbeyti » s'écrit « Sbeity » (Ahmad et Ali) : toutes les tables, textes et listes
do $$
declare r record; n int;
begin
  for r in
    select c.table_name, c.column_name, c.data_type
    from information_schema.columns c
    join information_schema.tables t on t.table_schema = c.table_schema and t.table_name = c.table_name and t.table_type = 'BASE TABLE'
    where c.table_schema = 'public' and c.data_type in ('text', 'jsonb')
  loop
    begin
      if r.data_type = 'text' then
        execute format(
          'update public.%I set %I = replace(replace(%I, ''Sbeyti'', ''Sbeity''), ''sbeyti'', ''sbeity'') where %I ilike ''%%sbeyti%%''',
          r.table_name, r.column_name, r.column_name, r.column_name);
      else
        execute format(
          'update public.%I set %I = replace(replace(%I::text, ''Sbeyti'', ''Sbeity''), ''sbeyti'', ''sbeity'')::jsonb where %I::text ilike ''%%sbeyti%%''',
          r.table_name, r.column_name, r.column_name, r.column_name);
      end if;
      get diagnostics n = row_count;
      if n > 0 then raise notice '% . % : % ligne(s)', r.table_name, r.column_name, n; end if;
    exception when others then
      raise notice '% . % ignoré : %', r.table_name, r.column_name, sqlerrm;
    end;
  end loop;
end $$;
-- Paiement : coordonnées affichées aux membres (Revolut, Wero, virement), modifiables par le Président
create table if not exists public.pay_settings (
  id int primary key default 1 check (id = 1),
  holder text check (holder is null or char_length(holder) <= 80),
  iban text check (iban is null or char_length(iban) <= 40),
  wero_url text check (wero_url is null or char_length(wero_url) <= 300),
  revolut_url text check (revolut_url is null or char_length(revolut_url) <= 300),
  updated_at timestamptz not null default now()
);
insert into public.pay_settings (id) values (1) on conflict do nothing;
alter table public.pay_settings enable row level security;
drop policy if exists "membres lisent les coordonnées de paiement" on public.pay_settings;
create policy "membres lisent les coordonnées de paiement" on public.pay_settings for select using (public.is_member());
drop policy if exists "président change les coordonnées de paiement" on public.pay_settings;
create policy "président change les coordonnées de paiement" on public.pay_settings for all using (public.is_admin()) with check (public.is_admin());

-- « J'ai payé » : le joueur prévient le Président, qui vérifie et valide (une fois par quart d'heure et par paiement)
create table if not exists public.payment_claims (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  label text not null check (char_length(label) <= 120),
  method text not null check (method in ('revolut', 'wero', 'virement')),
  created_at timestamptz not null default now()
);
alter table public.payment_claims enable row level security;
drop policy if exists "président voit les paiements annoncés" on public.payment_claims;
create policy "président voit les paiements annoncés" on public.payment_claims for select using (public.is_admin());

create or replace function public.claim_payment(what text, how text) returns void
language plpgsql security definer set search_path = public as $$
declare pres uuid; who text;
begin
  if auth.uid() is null then raise exception 'Connecte-toi d''abord.'; end if;
  if how not in ('revolut', 'wero', 'virement') then raise exception 'Moyen de paiement inconnu.'; end if;
  if exists (select 1 from public.payment_claims where user_id = auth.uid() and label = left(trim(what), 120)
             and created_at > now() - interval '15 minutes') then
    return; -- déjà prévenu
  end if;
  insert into public.payment_claims (user_id, label, method) values (auth.uid(), left(trim(what), 120), how);
  select profile_id into pres from public.president where id = 1;
  select coalesce(nullif(trim(pseudo), ''), 'Un joueur') into who from public.profiles where id = auth.uid();
  if pres is not null then
    perform public.send_push_to(array[pres],
      '💸 ' || coalesce(who, 'Un joueur') || ' dit avoir payé',
      left(trim(what), 120) || ' · par ' || case how when 'wero' then 'Wero' when 'virement' then 'virement' else 'Revolut' end
        || '. Vérifie et passe-le en payé ✅',
      jsonb_build_object('url', '/admin/inscriptions'));
  end if;
end $$;
revoke all on function public.claim_payment(text, text) from public, anon;
grant execute on function public.claim_payment(text, text) to authenticated;
-- Team of the Year : 6 joueurs choisis par le Président en fin de saison
create table if not exists public.season_teams (
  id uuid primary key default gen_random_uuid(),
  season text not null unique check (char_length(season) <= 20),
  players jsonb not null default '[]'::jsonb, -- [{ name, profile_id, photo_url }] : GB, DEF, DEF, ATT, ATT, remplaçant
  created_at timestamptz not null default now()
);
alter table public.season_teams enable row level security;
drop policy if exists "lecture publique" on public.season_teams;
create policy "lecture publique" on public.season_teams for select using (true);
drop policy if exists "président écrit" on public.season_teams;
create policy "président écrit" on public.season_teams for all using (public.is_admin()) with check (public.is_admin());

-- Révélations de fin de saison : la hype pour tous, sans dire qui (chacun ouvre l'appli pour découvrir)
create or replace function public.trg_season_team() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.send_push('🌍 LA TEAM OF THE YEAR EST TOMBÉE',
    'Les 6 meilleurs de la saison ' || new.season || ' sont connus. T''en fais partie ? 👀',
    jsonb_build_object('url', '/toty'));
  return new;
end $$;
drop trigger if exists season_team_published on public.season_teams;
create trigger season_team_published after insert on public.season_teams for each row execute function public.trg_season_team();

alter table public.season_awards add column if not exists created_at timestamptz not null default now();
create or replace function public.trg_season_award() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- Une seule notif par révélation : le vainqueur (rang 1 ou sans rang)
  if coalesce(new.rank, 1) <> 1 then return new; end if;
  perform public.send_push(
    case
      when new.title ilike '%ballon%' then '🏅 LE BALLON D''OR ' || new.season || ' EST ATTRIBUÉ'
      when new.title ilike '%main%' or new.title ilike '%gardien%' then '🧤 LA MAIN D''OR ' || new.season || ' EST ATTRIBUÉE'
      else '👟 LE SOULIER D''OR ' || new.season || ' EST ATTRIBUÉ'
    end,
    'Le verdict est tombé. Ouvre vite pour découvrir le vainqueur 👀',
    jsonb_build_object('url', '/classements'));
  return new;
end $$;
drop trigger if exists season_award_published on public.season_awards;
create trigger season_award_published after insert on public.season_awards for each row execute function public.trg_season_award();
-- Cartes spéciales : préparées automatiquement, révélées (ou ignorées) par le Président, avec une photo propre à chaque carte
create table if not exists public.card_reveals (
  id text primary key check (char_length(id) <= 200), -- « clé du joueur|identifiant de la carte »
  status text check (status in ('revealed', 'ignored')), -- vide : en attente
  photo_url text check (photo_url is null or char_length(photo_url) <= 500),
  revealed_at timestamptz
);
alter table public.card_reveals enable row level security;
drop policy if exists "lecture publique" on public.card_reveals;
create policy "lecture publique" on public.card_reveals for select using (true);
drop policy if exists "président écrit" on public.card_reveals;
create policy "président écrit" on public.card_reveals for all using (public.is_admin()) with check (public.is_admin());

-- Carte révélée : le joueur (s'il a un compte) reçoit sa notif, sans dire laquelle
create or replace function public.trg_card_reveal() returns trigger
language plpgsql security definer set search_path = public as $$
declare who text := split_part(new.id, '|', 1);
begin
  if new.status = 'revealed' and (tg_op = 'INSERT' or old.status is distinct from 'revealed')
     and who ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    perform public.send_push_to(array[who::uuid], '🃏 NOUVELLE CARTE DÉBLOQUÉE',
      'Une carte spéciale vient d''arriver dans ton profil. Va l''ouvrir 👀', jsonb_build_object('url', '/profil'));
  end if;
  return new;
end $$;
drop trigger if exists card_revealed on public.card_reveals;
create trigger card_revealed after insert or update on public.card_reveals for each row execute function public.trg_card_reveal();

-- Les anciennes cartes données à la main disparaissent : tout passe par les publications
delete from public.special_cards;
-- Paiements annoncés : reliés au five ou au tournoi, validés (ou refusés) en un geste par le Président
alter table public.payment_claims add column if not exists kind text check (kind in ('five', 'tournoi'));
alter table public.payment_claims add column if not exists ref_id uuid;
alter table public.payment_claims add column if not exists status text check (status in ('validated', 'refused'));
drop policy if exists "président gère les paiements annoncés" on public.payment_claims;
create policy "président gère les paiements annoncés" on public.payment_claims for update using (public.is_admin()) with check (public.is_admin());

create or replace function public.claim_payment(what text, how text, kind text default null, ref uuid default null) returns void
language plpgsql security definer set search_path = public as $$
declare pres uuid; who text;
begin
  if auth.uid() is null then raise exception 'Connecte-toi d''abord.'; end if;
  if how not in ('revolut', 'wero', 'virement') then raise exception 'Moyen de paiement inconnu.'; end if;
  if kind is not null and kind not in ('five', 'tournoi') then raise exception 'Paiement inconnu.'; end if;
  if exists (select 1 from public.payment_claims where user_id = auth.uid() and label = left(trim(what), 120)
             and status is null and created_at > now() - interval '15 minutes') then
    return; -- déjà prévenu
  end if;
  insert into public.payment_claims (user_id, label, method, kind, ref_id) values (auth.uid(), left(trim(what), 120), how, kind, ref);
  select profile_id into pres from public.president where id = 1;
  select coalesce(nullif(trim(pseudo), ''), 'Un joueur') into who from public.profiles where id = auth.uid();
  if pres is not null then
    perform public.send_push_to(array[pres],
      '💸 ' || coalesce(who, 'Un joueur') || ' dit avoir payé',
      left(trim(what), 120) || ' · par ' || case how when 'wero' then 'Wero' when 'virement' then 'virement' else 'Revolut' end
        || '. Vérifie et valide ✅',
      jsonb_build_object('url', '/admin/inscriptions'));
  end if;
end $$;
drop function if exists public.claim_payment(text, text);
revoke all on function public.claim_payment(text, text, text, uuid) from public, anon;
grant execute on function public.claim_payment(text, text, text, uuid) to authenticated;
-- Nouvelle photo ou vidéo dans le fil : une notif pour tous (sans aperçu), au plus une par heure et par membre
create or replace function public.trg_photo_posted() returns trigger
language plpgsql security definer set search_path = public as $$
declare who text := upper(coalesce(public.first_name_of(new.user_id), 'UN MEMBRE'));
begin
  if exists (select 1 from public.photos where user_id = new.user_id and id <> new.id and created_at > now() - interval '1 hour') then
    return new;
  end if;
  perform public.send_push_to(
    array(select distinct user_id from public.push_tokens where user_id is not null and user_id <> new.user_id),
    '📸 ' || who || ' VIENT DE POSTER',
    'Une nouvelle ' || case when new.media_type = 'video' then 'vidéo' else 'photo' end || ' dans le fil FIFAC. Viens voir 👀',
    jsonb_build_object('url', '/photo/' || new.id));
  return new;
end $$;
drop trigger if exists photo_posted on public.photos;
create trigger photo_posted after insert on public.photos for each row execute function public.trg_photo_posted();
-- Anniversaires : jour et mois seulement (« 07-03 »), sans l'année ni l'âge
alter table public.profiles add column if not exists birthday text check (birthday is null or birthday ~ '^(0[1-9]|[12][0-9]|3[01])-(0[1-9]|1[0-2])$');

create or replace function public.birthday_push() returns void
language plpgsql security definer set search_path = public as $$
declare p record; today text := to_char((now() at time zone 'Europe/Paris')::date, 'DD-MM');
begin
  for p in select id from public.profiles where birthday = today loop
    perform public.send_push('🎂 JOYEUX ANNIVERSAIRE ' || upper(public.first_name_of(p.id)) || ' !',
      'Découvre son palmarès et souhaite-lui sur la FIFAC 🎉', jsonb_build_object('url', '/joueur/' || p.id));
  end loop;
end $$;
revoke all on function public.birthday_push() from public, anon, authenticated;

-- Tous les jours à 8h UTC (9h ou 10h à Paris), avec pg_cron
do $$
begin
  create extension if not exists pg_cron;
  perform cron.schedule('fifac-anniversaires', '0 8 * * *', 'select public.birthday_push()');
exception when others then
  raise notice 'pg_cron indisponible : active-le dans Supabase puis relance ce bloc pour les anniversaires';
end $$;

-- ===== Mise à jour du 19 déc. 2026 (patch-2026-12-19.sql) =====
-- =====================================================================
--  Mise à jour : nouvelles cartes FIFAC, saisons, FIFAC Manager (pièces,
--  marché des cartes, mercato), paris gérés par tous les admins.
--  À coller une fois dans Supabase → SQL Editor → Run.
-- =====================================================================

-- 1. Saisons des cartes : c'est le Président qui clôt une saison et en ouvre une nouvelle
create table if not exists public.card_seasons (
  id serial primary key,
  label text not null check (char_length(label) between 2 and 30),
  started_at timestamptz not null default now(),
  ended_at timestamptz
);
alter table public.card_seasons enable row level security;
drop policy if exists "lecture des saisons" on public.card_seasons;
create policy "lecture des saisons" on public.card_seasons for select using (true);
drop policy if exists "président gère les saisons" on public.card_seasons;
create policy "président gère les saisons" on public.card_seasons for all using (public.is_admin()) with check (public.is_admin());
insert into public.card_seasons (label, started_at)
select '2026-2027', '2026-12-15' where not exists (select 1 from public.card_seasons);

create or replace function public.close_card_season(new_label text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Réservé au Président.'; end if;
  if char_length(trim(coalesce(new_label, ''))) < 2 then raise exception 'Donne un nom à la nouvelle saison.'; end if;
  update public.card_seasons set ended_at = now() where ended_at is null;
  insert into public.card_seasons (label, started_at) values (left(trim(new_label), 30), now());
end $$;
revoke all on function public.close_card_season(text) from public, anon;
grant execute on function public.close_card_season(text) to authenticated;

-- 2. Cartes données à la main (Ballon d'Or au top 5, Icône, cartes de tournoi, MOTM…)
create table if not exists public.card_awards (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in (
    'arbitre','motm','potm','gotm','totw','coupe_du_monde','ligue_des_champions','euro','copa_karim',
    'toty','ballon_or','soulier_or','main_or','revelation','premiere_selection','flashback','end_of_era',
    'icone','hall_of_fame','legende','goat')),
  player_key text not null check (char_length(player_key) <= 120), -- id du compte, ou « n:nom-normalisé »
  player_name text not null check (char_length(player_name) between 1 and 80),
  period text check (period is null or char_length(period) <= 40),
  rating int check (rating is null or rating between 1 and 99),
  stats int[] check (stats is null or array_length(stats, 1) = 6),
  photo_url text check (photo_url is null or char_length(photo_url) <= 500),
  status text not null default 'pending' check (status in ('pending', 'revealed')),
  ended_at timestamptz, -- GOAT : fin du règne
  created_at timestamptz not null default now(),
  revealed_at timestamptz
);
alter table public.card_awards enable row level security;
drop policy if exists "lecture des cartes révélées" on public.card_awards;
create policy "lecture des cartes révélées" on public.card_awards for select using (status = 'revealed' or public.is_admin());
drop policy if exists "président donne les cartes" on public.card_awards;
create policy "président donne les cartes" on public.card_awards for all using (public.is_admin()) with check (public.is_admin());

-- Carte révélée : notif au joueur ; GOAT : une seule personne à la fois
create or replace function public.trg_card_award() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'revealed' and (tg_op = 'INSERT' or old.status is distinct from 'revealed') then
    if new.kind = 'goat' then
      update public.card_awards set ended_at = now()
      where kind = 'goat' and status = 'revealed' and ended_at is null and id <> new.id;
    end if;
    if new.player_key ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      perform public.send_push_to(array[new.player_key::uuid], '🃏 NOUVELLE CARTE DÉBLOQUÉE',
        'Une carte spéciale vient d''arriver dans ton profil. Va l''ouvrir 👀', jsonb_build_object('url', '/profil'));
    end if;
  end if;
  return new;
end $$;
drop trigger if exists card_award_revealed on public.card_awards;
create trigger card_award_revealed after insert or update on public.card_awards for each row execute function public.trg_card_award();

-- 3. Cartes préparées toutes seules : note et stats de la version choisies à la révélation
alter table public.card_reveals add column if not exists rating int check (rating is null or rating between 1 and 99);
alter table public.card_reveals add column if not exists stats int[] check (stats is null or array_length(stats, 1) = 6);

-- 4. Fiche du joueur : poste et recadrage de la photo choisis par le Président
alter table public.player_cards add column if not exists position text
  check (position is null or position in ('Gardien', 'Défenseur', 'Milieu', 'Attaquant'));
alter table public.player_cards add column if not exists crop jsonb;

-- 5. Paris des Pronos : tous les admins peuvent créer, modifier, régler et supprimer
drop policy if exists "président crée les paris" on public.bets;
drop policy if exists "président règle les paris" on public.bets;
drop policy if exists "président supprime les paris" on public.bets;
drop policy if exists "admins créent les paris" on public.bets;
drop policy if exists "admins modifient les paris" on public.bets;
drop policy if exists "admins suppriment les paris" on public.bets;
create policy "admins créent les paris" on public.bets for insert with check (public.is_staff());
create policy "admins modifient les paris" on public.bets for update using (public.is_staff());
create policy "admins suppriment les paris" on public.bets for delete using (public.is_staff());
drop policy if exists "président retire un pari" on public.bet_entries;
drop policy if exists "admins retirent un pari" on public.bet_entries;
create policy "admins retirent un pari" on public.bet_entries for delete using (public.is_staff());
drop policy if exists "voir les paris" on public.bet_entries;
create policy "voir les paris" on public.bet_entries for select
  using (user_id = auth.uid() or not public.bet_open(bet_id) or public.is_staff());

-- 6. FIFAC Manager : versions des cartes, pièces, marché et mercato
alter table public.manager_leagues add column if not exists transfer_until timestamptz;
alter table public.manager_squads add column if not exists card_id text not null default 'base'
  check (char_length(card_id) <= 200);
alter table public.manager_squads drop constraint if exists manager_squads_league_id_player_id_key;
create unique index if not exists manager_squads_version on public.manager_squads (league_id, player_id, card_id);
create unique index if not exists manager_squads_one_per_team on public.manager_squads (league_id, user_id, player_id);

-- Mouvements de pièces (achats, ventes) ; les gains des duels se calculent à partir des résultats
create table if not exists public.manager_tx (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.manager_leagues(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  amount int not null,
  reason text not null default '' check (char_length(reason) <= 60),
  created_at timestamptz not null default now()
);
alter table public.manager_tx enable row level security;
drop policy if exists "voir les pièces" on public.manager_tx;
create policy "voir les pièces" on public.manager_tx for select using (auth.uid() is not null);
drop policy if exists "dépenser ses pièces" on public.manager_tx;
create policy "dépenser ses pièces" on public.manager_tx for insert with check (
  amount < 0 and (
    (user_id = auth.uid() and public.is_league_member(league_id))
    or public.is_league_creator(league_id)
  )
);
-- Ce qui a déjà été dépensé au mercato des ligues existantes
insert into public.manager_tx (league_id, user_id, amount, reason)
select s.league_id, s.user_id, -s.price, 'Mercato'
from public.manager_squads s
where not exists (select 1 from public.manager_tx t where t.league_id = s.league_id);

-- Cartes mises en vente entre coachs (prix fixe), pendant le mercato
create table if not exists public.manager_listings (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.manager_leagues(id) on delete cascade,
  squad_id uuid not null unique references public.manager_squads(id) on delete cascade,
  seller uuid not null references public.profiles(id) on delete cascade,
  price int not null check (price between 1 and 9999),
  created_at timestamptz not null default now()
);
alter table public.manager_listings enable row level security;
drop policy if exists "voir le marché" on public.manager_listings;
create policy "voir le marché" on public.manager_listings for select using (auth.uid() is not null);
drop policy if exists "mettre en vente" on public.manager_listings;
create policy "mettre en vente" on public.manager_listings for insert with check (
  seller = auth.uid() and exists (select 1 from public.manager_squads s where s.id = squad_id and s.user_id = auth.uid())
);
drop policy if exists "retirer de la vente" on public.manager_listings;
create policy "retirer de la vente" on public.manager_listings for delete using (seller = auth.uid());

-- Enchères secrètes sur les cartes : nouvelles cartes révélées (24 h) et joueurs libres pendant le mercato
create table if not exists public.manager_card_bids (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.manager_leagues(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  player_id uuid not null references public.profiles(id) on delete cascade,
  card_id text not null check (char_length(card_id) <= 200),
  ends_at timestamptz not null,
  amount int not null check (amount > 0),
  created_at timestamptz not null default now(),
  unique (league_id, user_id, player_id, card_id, ends_at)
);
alter table public.manager_card_bids enable row level security;
drop policy if exists "voir ses offres" on public.manager_card_bids;
create policy "voir ses offres" on public.manager_card_bids for select using (user_id = auth.uid() or ends_at <= now());
drop policy if exists "faire une offre" on public.manager_card_bids;
create policy "faire une offre" on public.manager_card_bids for insert
  with check (user_id = auth.uid() and public.is_league_member(league_id) and ends_at > now());
drop policy if exists "changer son offre" on public.manager_card_bids;
create policy "changer son offre" on public.manager_card_bids for update using (user_id = auth.uid() and ends_at > now());
drop policy if exists "retirer son offre" on public.manager_card_bids;
create policy "retirer son offre" on public.manager_card_bids for delete using (user_id = auth.uid() and ends_at > now());

-- Enchères terminées : qui l'a emporté
create table if not exists public.manager_card_drops (
  league_id uuid not null references public.manager_leagues(id) on delete cascade,
  player_id uuid not null references public.profiles(id) on delete cascade,
  card_id text not null,
  ends_at timestamptz not null,
  winner uuid references public.profiles(id) on delete set null,
  amount int,
  settled_at timestamptz not null default now(),
  primary key (league_id, player_id, card_id, ends_at)
);
alter table public.manager_card_drops enable row level security;
drop policy if exists "voir les enchères" on public.manager_card_drops;
create policy "voir les enchères" on public.manager_card_drops for select using (auth.uid() is not null);

-- Fin d'une enchère : la meilleure offre l'emporte (si le coach a de la place).
-- Version spéciale d'un joueur qu'il a déjà : elle remplace l'ancienne, qui redevient libre.
create or replace function public.manager_settle_drop(league uuid, player uuid, card text, ends timestamptz) returns void
language plpgsql security definer set search_path = public as $$
declare b record; win uuid; amt int; replaced boolean;
begin
  if not public.is_league_member(league) then raise exception 'Tu ne fais pas partie de cette ligue.'; end if;
  if ends > now() then raise exception 'L''enchère n''est pas terminée.'; end if;
  if exists (select 1 from public.manager_card_drops where league_id = league and player_id = player and card_id = card and ends_at = ends) then
    return;
  end if;
  -- version déjà prise (ex. carte or déjà dans une équipe) : personne ne l'emporte
  if not exists (select 1 from public.manager_squads where league_id = league and player_id = player and card_id = card) then
    for b in
      select * from public.manager_card_bids
      where league_id = league and player_id = player and card_id = card and ends_at = ends
      order by amount desc, created_at asc
    loop
      replaced := exists (select 1 from public.manager_squads where league_id = league and user_id = b.user_id and player_id = player);
      if not replaced and (select count(*) from public.manager_squads where league_id = league and user_id = b.user_id) >= 8 then
        continue; -- effectif complet
      end if;
      delete from public.manager_squads where league_id = league and user_id = b.user_id and player_id = player;
      insert into public.manager_squads (league_id, user_id, player_id, price, card_id) values (league, b.user_id, player, b.amount, card);
      insert into public.manager_tx (league_id, user_id, amount, reason) values (league, b.user_id, -b.amount, 'Enchère gagnée');
      win := b.user_id;
      amt := b.amount;
      exit;
    end loop;
  end if;
  insert into public.manager_card_drops (league_id, player_id, card_id, ends_at, winner, amount)
  values (league, player, card, ends, win, amt);
  if win is not null then
    perform public.send_push_to(array[win], '🔨 ENCHÈRE GAGNÉE',
      'Une nouvelle carte rejoint ton équipe FIFAC Manager.', jsonb_build_object('url', '/jeux/manager/' || league));
  end if;
end $$;
revoke all on function public.manager_settle_drop(uuid, uuid, text, timestamptz) from public, anon;
grant execute on function public.manager_settle_drop(uuid, uuid, text, timestamptz) to authenticated;

-- Achat d'une carte mise en vente par un autre coach (prix fixe)
create or replace function public.manager_buy_listing(listing uuid) returns void
language plpgsql security definer set search_path = public as $$
declare l public.manager_listings; s public.manager_squads; me uuid := auth.uid();
begin
  select * into l from public.manager_listings where id = listing;
  if not found then raise exception 'Cette carte n''est plus en vente.'; end if;
  if l.seller = me then raise exception 'C''est ta propre carte.'; end if;
  if not public.is_league_member(l.league_id) then raise exception 'Tu ne fais pas partie de cette ligue.'; end if;
  select * into s from public.manager_squads where id = l.squad_id;
  if exists (select 1 from public.manager_squads where league_id = l.league_id and user_id = me and player_id = s.player_id) then
    raise exception 'Tu as déjà ce joueur dans ton équipe.';
  end if;
  if (select count(*) from public.manager_squads where league_id = l.league_id and user_id = me) >= 8 then
    raise exception 'Ton effectif est complet (8 joueurs).';
  end if;
  delete from public.manager_listings where id = listing;
  update public.manager_squads set user_id = me, price = l.price where id = s.id;
  insert into public.manager_tx (league_id, user_id, amount, reason) values
    (l.league_id, me, -l.price, 'Achat au mercato'),
    (l.league_id, l.seller, l.price, 'Vente au mercato');
  perform public.send_push_to(array[l.seller], '💰 CARTE VENDUE',
    'Un coach vient d''acheter ta carte au mercato : +' || l.price || ' pièces.', jsonb_build_object('url', '/jeux/manager/' || l.league_id));
end $$;
revoke all on function public.manager_buy_listing(uuid) from public, anon;
grant execute on function public.manager_buy_listing(uuid) to authenticated;

-- Vente rapide à la banque : la moitié du prix payé
create or replace function public.manager_bank_sell(squad uuid) returns int
language plpgsql security definer set search_path = public as $$
declare s public.manager_squads; refund int;
begin
  select * into s from public.manager_squads where id = squad and user_id = auth.uid();
  if not found then raise exception 'Cette carte n''est pas dans ton équipe.'; end if;
  refund := greatest(0, s.price / 2);
  delete from public.manager_squads where id = s.id;
  if refund > 0 then
    insert into public.manager_tx (league_id, user_id, amount, reason) values (s.league_id, s.user_id, refund, 'Vente à la banque');
  end if;
  return refund;
end $$;
revoke all on function public.manager_bank_sell(uuid) from public, anon;
grant execute on function public.manager_bank_sell(uuid) to authenticated;

-- ===== Mise à jour du 21 déc. 2026 (patch-2026-12-21.sql) =====
-- =====================================================================
--  Mise à jour : archivage à la main (fives, compétitions), notifs de
--  j'aime groupées, pièces du FIFAC Manager vérifiées par Supabase,
--  rapidité (version des données pour le cache des cartes).
--  À coller une fois dans Supabase → SQL Editor → Run.
-- =====================================================================

-- 1. Archivage à la main : le président archive quand tout est réglé (rien n'est effacé)
alter table public.fives add column if not exists archived_at timestamptz;
alter table public.tournaments add column if not exists archived_at timestamptz;
-- Ce qui était déjà sorti des inscriptions avant cette mise à jour passe directement en archivé
do $$ begin
  if not exists (select 1 from public.fives where archived_at is not null)
     and not exists (select 1 from public.tournaments where archived_at is not null) then
    update public.fives set archived_at = now() where date < now() - interval '2 days';
    update public.tournaments set archived_at = now() where status = 'termine';
  end if;
end $$;

-- 2. Notifs de j'aime : la première tout de suite, puis une seule notif groupée par photo et par heure
create table if not exists public.photo_like_pushes (
  photo_id uuid primary key references public.photos(id) on delete cascade,
  last_sent timestamptz not null
);
alter table public.photo_like_pushes enable row level security; -- personne n'y touche depuis l'appli

create or replace function public.trg_photo_like() returns trigger
language plpgsql security definer set search_path = public as $$
declare owner uuid; last timestamptz; n int; who text;
begin
  select user_id into owner from public.photos where id = new.photo_id;
  if owner is null or owner = new.user_id then return new; end if;
  select last_sent into last from public.photo_like_pushes where photo_id = new.photo_id;
  if last is not null and last > now() - interval '1 hour' then return new; end if;
  select count(*) into n from public.photo_likes
  where photo_id = new.photo_id and user_id <> owner and (last is null or created_at > last);
  n := greatest(n, 1);
  who := public.first_name_of(new.user_id);
  perform public.send_push_to(array[owner],
    '❤️ ' || who || case when n > 1 then ' et ' || (n - 1) || ' autre' || case when n > 2 then 's' else '' end || ' ont' else ' a' end
      || ' aimé ta photo',
    'Va voir qui 👀', jsonb_build_object('url', '/photo/' || new.photo_id));
  insert into public.photo_like_pushes (photo_id, last_sent) values (new.photo_id, now())
  on conflict (photo_id) do update set last_sent = excluded.last_sent;
  return new;
end $$;
drop trigger if exists photo_liked on public.photo_likes;
create trigger photo_liked after insert on public.photo_likes for each row execute function public.trg_photo_like();

-- 3. FIFAC Manager : les pièces sont comptées par Supabase
-- Solde d'un coach = budget de départ + tous ses mouvements (gains des duels, achats, ventes)
create or replace function public.manager_balance(league uuid, coach uuid) returns int
language sql stable security definer set search_path = public as $$
  select l.budget + coalesce((select sum(amount) from public.manager_tx t where t.league_id = l.id and t.user_id = coach), 0)::int
  from public.manager_leagues l where l.id = league;
$$;
revoke all on function public.manager_balance(uuid, uuid) from public, anon;
grant execute on function public.manager_balance(uuid, uuid) to authenticated;

-- Gains des duels : enregistrés une seule fois par journée (un five noté)
create table if not exists public.manager_journees (
  league_id uuid not null references public.manager_leagues(id) on delete cascade,
  five_id uuid not null references public.fives(id) on delete cascade,
  recorded_at timestamptz not null default now(),
  primary key (league_id, five_id)
);
alter table public.manager_journees enable row level security;
drop policy if exists "voir les journées" on public.manager_journees;
create policy "voir les journées" on public.manager_journees for select using (auth.uid() is not null);

create or replace function public.manager_record_journee(league uuid, five uuid, results jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare l public.manager_leagues; r record; wins int := 0; losses int := 0; draws int := 0; byes int := 0; members int;
begin
  select * into l from public.manager_leagues where id = league;
  if not found or l.status = 'mercato' or l.started_at is null then raise exception 'Ligue pas encore lancée.'; end if;
  if not public.is_league_member(league) then raise exception 'Tu ne fais pas partie de cette ligue.'; end if;
  if exists (select 1 from public.manager_journees where league_id = league and five_id = five) then return; end if;
  if not exists (select 1 from public.fives f where f.id = five and f.date >= l.started_at)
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
  -- Chaque duel : une victoire et une défaite, ou deux nuls ; au plus un coach exempt
  if wins <> losses or draws % 2 <> 0 or byes > 1
     or (select count(distinct e->>'user') from jsonb_array_elements(results) e) <> members then
    raise exception 'Résultats incohérents.';
  end if;
  insert into public.manager_journees (league_id, five_id) values (league, five);
  insert into public.manager_tx (league_id, user_id, amount, reason)
  select league, (e->>'user')::uuid, (e->>'coins')::int, 'Duel'
  from jsonb_array_elements(results) e where (e->>'coins')::int > 0;
end $$;
revoke all on function public.manager_record_journee(uuid, uuid, jsonb) from public, anon;
grant execute on function public.manager_record_journee(uuid, uuid, jsonb) to authenticated;

-- Pas d'offre au-dessus de ses pièces
drop policy if exists "faire une offre" on public.manager_card_bids;
create policy "faire une offre" on public.manager_card_bids for insert
  with check (user_id = auth.uid() and public.is_league_member(league_id) and ends_at > now()
              and amount <= public.manager_balance(league_id, auth.uid()));
drop policy if exists "changer son offre" on public.manager_card_bids;
create policy "changer son offre" on public.manager_card_bids for update
  using (user_id = auth.uid() and ends_at > now())
  with check (amount <= public.manager_balance(league_id, auth.uid()));

-- Fin d'une enchère : la meilleure offre que le coach peut encore payer l'emporte
create or replace function public.manager_settle_drop(league uuid, player uuid, card text, ends timestamptz) returns void
language plpgsql security definer set search_path = public as $$
declare b record; win uuid; amt int; replaced boolean;
begin
  if not public.is_league_member(league) then raise exception 'Tu ne fais pas partie de cette ligue.'; end if;
  if ends > now() then raise exception 'L''enchère n''est pas terminée.'; end if;
  if exists (select 1 from public.manager_card_drops where league_id = league and player_id = player and card_id = card and ends_at = ends) then
    return;
  end if;
  if not exists (select 1 from public.manager_squads where league_id = league and player_id = player and card_id = card) then
    for b in
      select * from public.manager_card_bids
      where league_id = league and player_id = player and card_id = card and ends_at = ends
      order by amount desc, created_at asc
    loop
      if public.manager_balance(league, b.user_id) < b.amount then continue; end if; -- plus assez de pièces
      replaced := exists (select 1 from public.manager_squads where league_id = league and user_id = b.user_id and player_id = player);
      if not replaced and (select count(*) from public.manager_squads where league_id = league and user_id = b.user_id) >= 8 then
        continue; -- effectif complet
      end if;
      delete from public.manager_squads where league_id = league and user_id = b.user_id and player_id = player;
      insert into public.manager_squads (league_id, user_id, player_id, price, card_id) values (league, b.user_id, player, b.amount, card);
      insert into public.manager_tx (league_id, user_id, amount, reason) values (league, b.user_id, -b.amount, 'Enchère gagnée');
      win := b.user_id;
      amt := b.amount;
      exit;
    end loop;
  end if;
  insert into public.manager_card_drops (league_id, player_id, card_id, ends_at, winner, amount)
  values (league, player, card, ends, win, amt);
  if win is not null then
    perform public.send_push_to(array[win], '🔨 ENCHÈRE GAGNÉE',
      'Une nouvelle carte rejoint ton équipe FIFAC Manager.', jsonb_build_object('url', '/jeux/manager/' || league));
  end if;
end $$;

-- Achat au mercato : refusé sans assez de pièces
create or replace function public.manager_buy_listing(listing uuid) returns void
language plpgsql security definer set search_path = public as $$
declare l public.manager_listings; s public.manager_squads; me uuid := auth.uid();
begin
  select * into l from public.manager_listings where id = listing;
  if not found then raise exception 'Cette carte n''est plus en vente.'; end if;
  if l.seller = me then raise exception 'C''est ta propre carte.'; end if;
  if not public.is_league_member(l.league_id) then raise exception 'Tu ne fais pas partie de cette ligue.'; end if;
  if public.manager_balance(l.league_id, me) < l.price then raise exception 'Pas assez de pièces.'; end if;
  select * into s from public.manager_squads where id = l.squad_id;
  if exists (select 1 from public.manager_squads where league_id = l.league_id and user_id = me and player_id = s.player_id) then
    raise exception 'Tu as déjà ce joueur dans ton équipe.';
  end if;
  if (select count(*) from public.manager_squads where league_id = l.league_id and user_id = me) >= 8 then
    raise exception 'Ton effectif est complet (8 joueurs).';
  end if;
  delete from public.manager_listings where id = listing;
  update public.manager_squads set user_id = me, price = l.price where id = s.id;
  insert into public.manager_tx (league_id, user_id, amount, reason) values
    (l.league_id, me, -l.price, 'Achat au mercato'),
    (l.league_id, l.seller, l.price, 'Vente au mercato');
  perform public.send_push_to(array[l.seller], '💰 CARTE VENDUE',
    'Un coach vient d''acheter ta carte au mercato : +' || l.price || ' pièces.', jsonb_build_object('url', '/jeux/manager/' || l.league_id));
end $$;

-- 4. Rapidité : un numéro de version change à chaque modification des données des cartes.
--    Tant qu'il ne bouge pas, chaque téléphone réutilise les cartes déjà calculées.
create table if not exists public.data_versions (
  id text primary key,
  v bigint not null default 1,
  updated_at timestamptz not null default now()
);
alter table public.data_versions enable row level security;
drop policy if exists "lecture des versions" on public.data_versions;
create policy "lecture des versions" on public.data_versions for select using (true);
insert into public.data_versions (id) values ('careers') on conflict (id) do nothing;

create or replace function public.bump_careers_version() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.data_versions set v = v + 1, updated_at = now() where id = 'careers';
  return null;
end $$;

do $$
declare t text;
begin
  foreach t in array array[
    'profiles','profile_identities','profile_legacy','players','teams','tournaments','matches','goals','awards',
    'weekly_teams','season_awards','monthly_awards','player_cards','callups','callup_players','card_reveals',
    'card_awards','card_seasons','president','admins'
  ] loop
    if to_regclass('public.' || t) is not null then
      execute format('drop trigger if exists bump_careers on public.%I', t);
      execute format('create trigger bump_careers after insert or update or delete on public.%I for each statement execute function public.bump_careers_version()', t);
    end if;
  end loop;
end $$;

-- ===== Mise à jour du 22 déc. 2026 (patch-2026-12-22.sql) =====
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


-- =====================================================================
--  FIFAC · mise à jour du 23 décembre 2026 : FIFAC League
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
    raise exception 'La FIFAC League ne se joue qu''aux fives officiels.';
  end if;
  return new;
end $$;
drop trigger if exists five_leagues_officiel on public.five_leagues;
create trigger five_leagues_officiel before insert on public.five_leagues
  for each row execute function public.five_leagues_officiel();


-- =====================================================================
--  FIFAC · mise à jour du 23 décembre 2026 (2) : notifications de la FIFAC League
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
            'FIFAC League : tu joues chez les ' || (t ->> 'name') || ' ' || public.five_league_emoji(t ->> 'name') || '. Suis les scores en direct.',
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
            'Les ' || (t ->> 'name') || ' ' || public.five_league_emoji(t ->> 'name') || ' finissent 1ers de la FIFAC League. Bien joué la légende 🔥',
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

-- ---------------------------------------------------------------------
-- Rappel de la veille : avec le nombre d'inscrits
-- « ⚽ Five officiel demain à 11h30 » · « Five Paris 18 · 18 joueurs, ça va être chaud 🔥 »
-- ---------------------------------------------------------------------
create or replace function public.send_five_reminders() returns int
language plpgsql security definer set search_path = public as $$
declare f public.fives; who uuid[]; sent int := 0; heure text; n int; ambiance text;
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
    select least(count(*), f.capacity) into n from public.five_signups where five_id = f.id;
    heure := to_char(f.date at time zone 'Europe/Paris', 'HH24"h"MI');
    if f.reminded_eve_at is null and f.date > now() + interval '2 hours 15 minutes' then
      ambiance := case
        when n >= 18 then n || ' joueurs, ça va être chaud 🔥'
        when n >= 12 then n || ' joueurs, ça va bien jouer ⚽'
        else n || ' joueurs pour l''instant, ramène du monde 📣'
      end;
      if who is not null then
        perform public.send_push_to(who, '⚽ Five officiel demain à ' || heure,
          coalesce(f.location || ' · ', '') || ambiance, jsonb_build_object('url', '/five/' || f.id));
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


-- =====================================================================
--  FIFAC · correctif du 27 décembre 2026
--  FIFAC League : la notification « C'est parti, tu joues chez les … » pouvait partir
--  en double quand les équipes avaient été publiées avant de lancer la soirée.
--  À coller dans Supabase → SQL Editor → Run (une seule fois), après les fichiers 8 et 9.
-- =====================================================================

create or replace function public.five_leagues_notify() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  t jsonb;
  i int;
  users uuid[];
  win int;
begin
  -- Avec « insert … on conflict » (ce que fait l'app), l'insert passe d'abord ici puis la mise à jour :
  -- si la soirée existe déjà, on laisse la mise à jour s'en occuper (sinon les notifs partent en double)
  if tg_op = 'INSERT' and exists (select 1 from public.five_leagues where id = new.id) then
    return new;
  end if;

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
            'FIFAC League : tu joues chez les ' || (t ->> 'name') || ' ' || public.five_league_emoji(t ->> 'name') || '. Suis les scores en direct.',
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
            'Les ' || (t ->> 'name') || ' ' || public.five_league_emoji(t ->> 'name') || ' finissent 1ers de la FIFAC League. Bien joué la légende 🔥',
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


-- ---------------------------------------------------------------------
-- Sécurité : seuls les membres (code d'invitation validé) peuvent publier,
-- liker, commenter, signaler, s'inscrire à un five, parier et pronostiquer.
-- (Avant : un compte créé sans code pouvait le faire en passant par l'API.)
-- ---------------------------------------------------------------------
drop policy if exists "auteur publie" on public.photos;
create policy "auteur publie" on public.photos for insert to authenticated
  with check (user_id = auth.uid() and public.is_member());

drop policy if exists "chacun commente" on public.photo_comments;
create policy "chacun commente" on public.photo_comments for insert to authenticated
  with check (user_id = auth.uid() and public.is_member());

drop policy if exists "chacun like" on public.photo_likes;
create policy "chacun like" on public.photo_likes for insert to authenticated
  with check (user_id = auth.uid() and public.is_member());

drop policy if exists "chacun signale" on public.photo_reports;
create policy "chacun signale" on public.photo_reports for insert to authenticated
  with check (reporter_id = auth.uid() and public.is_member());

drop policy if exists "commenter" on public.article_comments;
create policy "commenter" on public.article_comments for insert
  with check (user_id = auth.uid() and public.is_member());

drop policy if exists "liker" on public.article_likes;
create policy "liker" on public.article_likes for insert
  with check (user_id = auth.uid() and public.is_member());

drop policy if exists "signaler" on public.comment_reports;
create policy "signaler" on public.comment_reports for insert
  with check (reporter_id = auth.uid() and public.is_member());

drop policy if exists "s'inscrire" on public.five_signups;
create policy "s'inscrire" on public.five_signups for insert
  with check (user_id = auth.uid() and public.is_member()
    and exists (select 1 from public.fives f where f.id = five_signups.five_id and f.status = 'ouvert'));

drop policy if exists "parier" on public.bet_entries;
create policy "parier" on public.bet_entries for insert
  with check (user_id = auth.uid() and public.is_member() and public.bet_open(bet_id));

drop policy if exists "pronostiquer" on public.predictions;
create policy "pronostiquer" on public.predictions for insert
  with check (user_id = auth.uid() and public.is_member() and public.match_open(match_id));

-- Fonctions internes (utilisées par les notifications) : plus appelables directement
revoke execute on function public.first_name_of(uuid) from public, anon, authenticated;
revoke execute on function public.mentioned_in(text, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Palmarès : un joueur dont le Président a corrigé le nom sur la carte
-- (faute de frappe dans l'historique) est relié à son ancien palmarès
-- quand il s'inscrit avec le bon nom.
-- ---------------------------------------------------------------------
create or replace function public.guard_player_key() returns trigger
language plpgsql security definer set search_path = public as $$
declare ident text;
begin
  if new.player_key is not distinct from old.player_key or new.player_key is null or public.is_admin() then
    return new;
  end if;
  select public.pseudo_key(first_name || last_name) into ident from public.profile_identities where id = new.id;
  if ident is not distinct from new.player_key then
    return new;
  end if;
  -- Nom corrigé par le Président sur la carte de ce joueur de l'historique
  if exists (
    select 1 from public.player_cards c
    where c.id = 'n:' || new.player_key and c.name is not null and public.pseudo_key(c.name) = ident
  ) then
    return new;
  end if;
  raise exception 'Ce nom ne correspond pas à ton identité.';
end $$;

-- FIFAC · 30 décembre 2026 : dernière activité des membres
-- À chaque ouverture de l'appli, l'heure est notée (au plus une fois toutes les 10 minutes).
-- Seul le Président la lit (Espace président > Membres). Le membre ne peut que mettre à jour la sienne,
-- via la fonction touch_activity(). La ligne disparaît avec le compte.
-- Le fichier peut être relancé sans risque.

create table if not exists public.member_activity (
  id uuid primary key references auth.users (id) on delete cascade,
  last_seen_at timestamptz not null default now()
);

alter table public.member_activity enable row level security;

drop policy if exists "activite lue par le president" on public.member_activity;
create policy "activite lue par le president" on public.member_activity
  for select using (public.is_admin());

-- Aucune écriture directe : seulement par la fonction ci-dessous, pour soi-même
revoke insert, update, delete on public.member_activity from anon, authenticated;

create or replace function public.touch_activity() returns void
language sql security definer set search_path = public as $$
  insert into public.member_activity (id, last_seen_at)
  select auth.uid(), now()
  where auth.uid() is not null
  on conflict (id) do update set last_seen_at = excluded.last_seen_at
  where public.member_activity.last_seen_at < now() - interval '5 minutes';
$$;

revoke all on function public.touch_activity() from public, anon;
grant execute on function public.touch_activity() to authenticated;

-- Inscription ajoutée à la main par le Président : le téléphone devient facultatif
-- (il est repris tout seul du compte du joueur quand il en a un)
alter table public.registrations alter column phone drop not null;
alter table public.registrations drop constraint if exists registrations_phone_check;
alter table public.registrations add constraint registrations_phone_check
  check (phone is null or char_length(phone) between 8 and 25);

-- Le Président supprime définitivement le compte d'un membre (faux numéro, fausses infos…).
-- Même effet que « Supprimer mon compte » : profil, publications, commentaires, likes et inscriptions liées
-- disparaissent ; le palmarès (matchs, buts, titres) reste au nom du joueur. S'il revient, il doit recréer
-- un compte et entrer à nouveau un code d'invitation. Impossible sur soi-même ou sur un admin.
create or replace function public.admin_delete_account(target uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Réservé au Président.'; end if;
  if target is null or target = auth.uid() then raise exception 'Tu ne peux pas supprimer ton propre compte ici.'; end if;
  if exists (select 1 from public.admins where id = target) then
    raise exception 'C''est un admin : retire-lui d''abord ses droits.';
  end if;
  delete from auth.users where id = target;
  if not found then raise exception 'Compte introuvable (déjà supprimé ?).'; end if;
end $$;
revoke all on function public.admin_delete_account(uuid) from public, anon;
grant execute on function public.admin_delete_account(uuid) to authenticated;

-- Supporters : membres de la communauté qui ne jouent pas. Pas de carte, pas dans les classements,
-- la Collection ni le Ballon d'Or ; ils gardent tout le reste (fil, Journal, matchs, Jeux).
-- Seul le Président change le statut.
create table if not exists public.supporters (
  id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.supporters enable row level security;
drop policy if exists "supporters lus par les membres" on public.supporters;
create policy "supporters lus par les membres" on public.supporters for select using (public.is_member() or public.is_admin());
drop policy if exists "supporters geres par le president" on public.supporters;
create policy "supporters geres par le president" on public.supporters for all using (public.is_admin()) with check (public.is_admin());
drop trigger if exists bump_careers on public.supporters;
create trigger bump_careers after insert or update or delete on public.supporters
  for each statement execute function public.bump_careers_version();

-- Joueurs archivés : les membres peuvent lire la liste (seulement des identifiants), pour que leurs
-- cartes disparaissent de la Collection FIFAC chez tout le monde. Seul le Président archive.
drop policy if exists "membres lisent les archives" on public.archived_players;
create policy "membres lisent les archives" on public.archived_players for select using (public.is_member());


-- Le téléphone reste obligatoire quand un membre s'inscrit lui-même (seul le Président peut l'omettre)
drop policy if exists "s'inscrire" on public.registrations;
create policy "s'inscrire" on public.registrations for insert with check (
  (user_id = auth.uid() and public.is_member() and phone is not null
    and exists (select 1 from public.tournaments t where t.id = tournament_id and t.registrations_open))
  or public.is_admin()
);

-- Activité : chaque notification envoyée est aussi gardée 30 jours dans l'appli (cloche 🔔 + écran Activité),
-- pour rattraper ce qu'on a effacé du téléphone. user_id vide = envoyée à tout le monde.
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete cascade,
  title text not null,
  body text not null default '',
  url text,
  created_at timestamptz not null default now()
);
create index if not exists notifications_recentes on public.notifications (created_at desc);
create index if not exists notifications_par_membre on public.notifications (user_id, created_at desc);
alter table public.notifications enable row level security;
drop policy if exists "lire ses notifications" on public.notifications;
create policy "lire ses notifications" on public.notifications for select
  using (user_id = auth.uid() or (user_id is null and public.is_member()));
revoke insert, update, delete on public.notifications from anon, authenticated;

create or replace function public.send_push(title text, body text, data jsonb default '{}') returns void
language plpgsql security definer set search_path = public as $$
declare batch jsonb;
begin
  insert into public.notifications (user_id, title, body, url) values (null, title, coalesce(body, ''), data ->> 'url');
  delete from public.notifications where created_at < now() - interval '30 days';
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

create or replace function public.send_push_to(users uuid[], title text, body text, data jsonb default '{}') returns void
language plpgsql security definer set search_path = public as $$
declare batch jsonb;
begin
  if users is null or coalesce(array_length(users, 1), 0) = 0 then return; end if;
  insert into public.notifications (user_id, title, body, url)
    select distinct u, title, coalesce(body, ''), data ->> 'url'
    from unnest(users) u join auth.users a on a.id = u;
  for batch in
    select jsonb_agg(jsonb_build_object('to', token, 'title', title, 'body', body, 'sound', 'default', 'data', data))
    from (select token, (row_number() over () - 1) / 100 as g from public.push_tokens where user_id = any(users)) t group by g
  loop
    perform net.http_post(
      url := 'https://exp.host/--/api/v2/push/send',
      body := batch,
      headers := '{"Content-Type":"application/json"}'::jsonb
    );
  end loop;
end $$;
revoke all on function public.send_push_to(uuid[], text, text, jsonb) from public, anon, authenticated;

-- Réactions sur les commentaires (photos et Journal) : ❤️ et 😂. Un membre réagit en son nom, retire la sienne.
create table if not exists public.comment_reactions (
  id uuid primary key default gen_random_uuid(),
  photo_comment_id uuid references public.photo_comments (id) on delete cascade,
  article_comment_id uuid references public.article_comments (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  emoji text not null check (emoji in ('❤️', '😂')),
  created_at timestamptz not null default now(),
  check ((photo_comment_id is null) <> (article_comment_id is null))
);
create unique index if not exists comment_reactions_unique_photo on public.comment_reactions (photo_comment_id, user_id, emoji) where photo_comment_id is not null;
create unique index if not exists comment_reactions_unique_article on public.comment_reactions (article_comment_id, user_id, emoji) where article_comment_id is not null;
alter table public.comment_reactions enable row level security;
drop policy if exists "membres voient les reactions" on public.comment_reactions;
create policy "membres voient les reactions" on public.comment_reactions for select using (public.is_member());
drop policy if exists "reagir" on public.comment_reactions;
create policy "reagir" on public.comment_reactions for insert with check (user_id = auth.uid() and public.is_member());
drop policy if exists "retirer sa reaction" on public.comment_reactions;
create policy "retirer sa reaction" on public.comment_reactions for delete using (user_id = auth.uid() or public.is_admin());

-- Statut des non-joueurs : « supporter » (pas de carte) ou « arbitre » (carte Arbitre au lieu de la carte or)
alter table public.supporters add column if not exists role text not null default 'supporter';
alter table public.supporters drop constraint if exists supporters_role_check;
alter table public.supporters add constraint supporters_role_check check (role in ('supporter', 'arbitre'));

-- Trêve FIFAC : décidée par le Président (dates + message facultatif). Bandeau à l'accueil pendant la période,
-- et une notification à tout le monde quand il l'annonce.
create table if not exists public.treve (
  id int primary key default 1 check (id = 1),
  active boolean not null default false,
  starts_on date,
  ends_on date, -- dernier jour de trêve (reprise le lendemain)
  message text check (message is null or char_length(message) <= 200),
  updated_at timestamptz not null default now()
);
insert into public.treve (id) values (1) on conflict do nothing;
alter table public.treve enable row level security;
drop policy if exists "membres voient la treve" on public.treve;
create policy "membres voient la treve" on public.treve for select using (public.is_member());
drop policy if exists "president gere la treve" on public.treve;
create policy "president gere la treve" on public.treve for all using (public.is_admin()) with check (public.is_admin());

create or replace function public.treve_notify() returns trigger
language plpgsql security definer set search_path = public as $$
declare days int; reprise date;
begin
  if new.active and new.starts_on is not null and new.ends_on is not null
     and (not old.active or new.starts_on is distinct from old.starts_on or new.ends_on is distinct from old.ends_on) then
    days := new.ends_on - new.starts_on + 1;
    reprise := new.ends_on + 1;
    perform public.send_push(
      '⏸️ Trêve FIFAC',
      'La FIFAC t''annonce une trêve de ' || days || ' jour' || case when days > 1 then 's' else '' end
        || ' : reprise le ' || extract(day from reprise)::int || ' '
        || lower(public.fr_month(to_char(reprise, 'YYYY-MM'))) || ' 💪',
      jsonb_build_object('url', '/')
    );
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists treve_notify on public.treve;
create trigger treve_notify before update on public.treve for each row execute function public.treve_notify();

-- FIFAC · 31 décembre 2026 : le Président est prévenu des likes et commentaires sur le Journal et les Temps forts
-- Likes : au plus une notification par heure et par article (« Ali et 4 autres ont aimé… »).
-- Commentaires : une notification à chaque commentaire. Rien pour ses propres likes et commentaires.
-- Le fichier peut être relancé sans risque. Rien à changer dans l'appli.

create table if not exists public.article_like_pushes (
  article_id uuid primary key references public.articles (id) on delete cascade,
  last_sent timestamptz not null
);
alter table public.article_like_pushes enable row level security; -- aucune lecture depuis l'appli

create or replace function public.trg_article_like_president() returns trigger
language plpgsql security definer set search_path = public as $$
declare pres uuid; last timestamptz; n int; who text; title text; kind text;
begin
  select profile_id into pres from public.president where id = 1;
  if pres is null or pres = new.user_id then return new; end if;
  select last_sent into last from public.article_like_pushes where article_id = new.article_id;
  if last is not null and last > now() - interval '1 hour' then return new; end if;
  select a.title, a.category into title, kind from public.articles a where a.id = new.article_id;
  select count(*) into n from public.article_likes
  where article_id = new.article_id and user_id <> pres and (last is null or created_at > last);
  n := greatest(n, 1);
  who := public.first_name_of(new.user_id);
  perform public.send_push_to(array[pres],
    '❤️ ' || who || case when n > 1 then ' et ' || (n - 1) || ' autre' || case when n > 2 then 's' else '' end || ' ont' else ' a' end
      || ' aimé ' || case when kind = 'fsf' then 'le temps fort' else 'le Journal' end,
    '« ' || left(coalesce(title, ''), 80) || ' »', jsonb_build_object('url', '/article/' || new.article_id));
  insert into public.article_like_pushes (article_id, last_sent) values (new.article_id, now())
  on conflict (article_id) do update set last_sent = excluded.last_sent;
  return new;
end $$;
drop trigger if exists article_liked_president on public.article_likes;
create trigger article_liked_president after insert on public.article_likes
  for each row execute function public.trg_article_like_president();

create or replace function public.trg_article_comment_president() returns trigger
language plpgsql security definer set search_path = public as $$
declare pres uuid; title text; kind text;
begin
  select profile_id into pres from public.president where id = 1;
  if pres is null or pres = new.user_id then return new; end if;
  select a.title, a.category into title, kind from public.articles a where a.id = new.article_id;
  perform public.send_push_to(array[pres],
    '💬 ' || public.first_name_of(new.user_id) || ' a commenté ' || case when kind = 'fsf' then 'le temps fort' else 'le Journal' end,
    '« ' || left(new.body, 120) || ' »', jsonb_build_object('url', '/article/' || new.article_id));
  return new;
end $$;
drop trigger if exists article_commented_president on public.article_comments;
create trigger article_commented_president after insert on public.article_comments
  for each row execute function public.trg_article_comment_president();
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
-- =====================================================================
--  FIFAC · mise à jour du 1er janvier 2027 (2) : notifications fiables
--  · Envoi téléphone par téléphone : un jeton invalide ou d'une autre appli ne bloque plus tout le monde
--  · Seuls les membres reçoivent (plus aucun téléphone sans compte)
--  · Le Président écrit ses propres notifications
--  · Rappel 2 h avant la fin d'un prono, à ceux qui n'ont pas joué
--  · Ménage automatique des téléphones désinstallés
--  À coller dans Supabase → SQL Editor → Run. Sans risque si lancé deux fois.
-- =====================================================================

-- 1) Enregistrer son téléphone : seulement connecté (plus de jeton anonyme)
create or replace function public.register_push_token(t text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or t is null or length(t) > 200 then return; end if;
  insert into public.push_tokens (token, user_id) values (t, auth.uid())
  on conflict (token) do update set user_id = excluded.user_id, updated_at = now();
end $$;
revoke all on function public.register_push_token(text) from public, anon;
grant execute on function public.register_push_token(text) to authenticated;
delete from public.push_tokens where user_id is null;

-- 2) Les téléphones qui reçoivent : ceux des membres (et du Président / des admins). Tout le monde reçoit tout.
drop function if exists public.push_targets(uuid[], text);
create or replace function public.push_targets(users uuid[]) returns setof text
language sql stable security definer set search_path = public as $$
  select t.token
  from public.push_tokens t
  where t.user_id is not null
    and (users is null or t.user_id = any(users))
    and (exists (select 1 from public.members m where m.id = t.user_id) or exists (select 1 from public.admins a where a.id = t.user_id))
$$;
revoke all on function public.push_targets(uuid[]) from public, anon, authenticated;

-- Envoi : un message par téléphone (Expo refuse tout un paquet si un seul jeton vient d'une autre appli)
create or replace function public.push_each(users uuid[], title text, body text, data jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare tok text; n int := 0;
begin
  for tok in select public.push_targets(users) loop
    perform net.http_post(
      url := 'https://exp.host/--/api/v2/push/send',
      body := jsonb_build_array(jsonb_build_object('to', tok, 'title', title, 'body', body, 'sound', 'default', 'data', data)),
      headers := '{"Content-Type":"application/json","Accept":"application/json"}'::jsonb
    );
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.push_each(uuid[], text, text, jsonb) from public, anon, authenticated;

create or replace function public.send_push(title text, body text, data jsonb default '{}') returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into public.notifications (user_id, title, body, url) values (null, title, coalesce(body, ''), data ->> 'url');
  delete from public.notifications where created_at < now() - interval '30 days';
  perform public.push_each(null, title, body, coalesce(data, '{}'::jsonb));
end $$;
revoke all on function public.send_push(text, text, jsonb) from public, anon, authenticated;

create or replace function public.send_push_to(users uuid[], title text, body text, data jsonb default '{}') returns void
language plpgsql security definer set search_path = public as $$
begin
  if users is null or coalesce(array_length(users, 1), 0) = 0 then return; end if;
  insert into public.notifications (user_id, title, body, url)
    select distinct u, title, coalesce(body, ''), data ->> 'url'
    from unnest(users) u join auth.users a on a.id = u;
  perform public.push_each(users, title, body, coalesce(data, '{}'::jsonb));
end $$;
revoke all on function public.send_push_to(uuid[], text, text, jsonb) from public, anon, authenticated;

-- 3) Le Président écrit une notification à tous les membres : renvoie le nombre de téléphones touchés
create or replace function public.president_broadcast(title text, body text, url text default null) returns int
language plpgsql security definer set search_path = public as $$
declare d jsonb;
begin
  if not public.is_admin() then raise exception 'Réservé au Président.'; end if;
  if coalesce(trim(title), '') = '' or length(title) > 80 or length(coalesce(body, '')) > 240 then
    raise exception 'Titre (80 caractères max) et message (240 max).';
  end if;
  if url is not null and url !~ '^/[a-z0-9/_-]*$' then raise exception 'Lien invalide.'; end if;
  d := jsonb_build_object('url', url);
  insert into public.notifications (user_id, title, body, url) values (null, title, coalesce(body, ''), url);
  return public.push_each(null, title, coalesce(body, ''), d);
end $$;
revoke all on function public.president_broadcast(text, text, text) from public, anon;
grant execute on function public.president_broadcast(text, text, text) to authenticated;

-- 4) Rappel 2 h avant la fin : pronos spéciaux et scores des matchs, à ceux qui n'ont pas joué
alter table public.bets add column if not exists reminded_at timestamptz;
alter table public.matches add column if not exists prono_reminded_at timestamptz;

create or replace function public.remind_pronos() returns void
language plpgsql security definer set search_path = public as $$
declare b record; t record; users uuid[];
begin
  -- Pronos spéciaux qui ferment dans moins de 2 h (pas ceux créés il y a moins d'une heure : déjà notifiés)
  for b in
    select * from public.bets
    where status = 'ouvert' and reminded_at is null and closes_at between now() and now() + interval '2 hours'
      and created_at < now() - interval '1 hour'
  loop
    select array_agg(m.id) into users from public.members m
      where not exists (select 1 from public.bet_entries e where e.bet_id = b.id and e.user_id = m.id);
    perform public.send_push_to(users, '⏳ PLUS QUE 2 H POUR TON PRONO',
      b.title || ' : fais ton choix avant la fermeture.', jsonb_build_object('url', '/jeux/pari/' || b.id));
    update public.bets set reminded_at = now() where id = b.id;
  end loop;

  -- Scores des matchs : les matchs d'une compétition qui commencent dans moins de 2 h
  for t in
    select m.tournament_id, tr.name, array_agg(m.id) as ids
    from public.matches m join public.tournaments tr on tr.id = m.tournament_id
    where m.status = 'a_venir' and m.prono_reminded_at is null and m.kickoff between now() and now() + interval '2 hours'
      and not coalesce(tr.test, false)
    group by m.tournament_id, tr.name
  loop
    select array_agg(mb.id) into users from public.members mb
      where exists (
        select 1 from unnest(t.ids) mid
        where not exists (select 1 from public.predictions p where p.match_id = mid and p.user_id = mb.id)
      );
    perform public.send_push_to(users, '⏳ LES MATCHS COMMENCENT BIENTÔT',
      'Tes pronos pour la ' || t.name || ' ferment au coup d''envoi. À toi de jouer !', jsonb_build_object('url', '/jeux/pronos'));
    update public.matches set prono_reminded_at = now() where id = any(t.ids);
  end loop;
end $$;
revoke all on function public.remind_pronos() from public, anon, authenticated;

-- 5) Ménage : les téléphones qu'Expo déclare désinstallés ne reçoivent plus rien
create or replace function public.purge_dead_push_tokens() returns void
language plpgsql security definer set search_path = public as $$
begin
  if to_regclass('net._http_response') is null then return; end if;
  delete from public.push_tokens where token in (
    select x -> 'details' ->> 'expoPushToken'
    from net._http_response r, jsonb_array_elements(case when r.content ~ '^\s*\{' then r.content::jsonb -> 'data' else '[]'::jsonb end) x
    where r.created > now() - interval '2 days' and x ->> 'status' = 'error' and x -> 'details' ->> 'error' = 'DeviceNotRegistered'
  );
exception when others then
  raise notice 'Ménage des jetons ignoré : %', sqlerrm;
end $$;
revoke all on function public.purge_dead_push_tokens() from public, anon, authenticated;

do $$
begin
  create extension if not exists pg_cron;
  if exists (select 1 from cron.job where jobname = 'fifac-rappels-pronos') then perform cron.unschedule('fifac-rappels-pronos'); end if;
  perform cron.schedule('fifac-rappels-pronos', '*/15 * * * *', 'select public.remind_pronos()');
  if exists (select 1 from cron.job where jobname = 'fifac-menage-notifs') then perform cron.unschedule('fifac-menage-notifs'); end if;
  perform cron.schedule('fifac-menage-notifs', '7 * * * *', 'select public.purge_dead_push_tokens()');
exception when others then
  raise notice 'pg_cron indisponible : active-le dans Database → Extensions, puis relance ce fichier. (%)', sqlerrm;
end $$;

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

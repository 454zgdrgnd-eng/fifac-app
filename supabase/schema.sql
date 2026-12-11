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
  motm_vote_open boolean not null default false,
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

create table public.motm_votes (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  device_id text not null,
  created_at timestamptz not null default now(),
  unique (match_id, device_id)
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

-- Votes : tout le monde peut voir les résultats et voter (si le vote est ouvert)
create policy "lecture votes" on public.motm_votes for select using (true);
create policy "voter" on public.motm_votes for insert with check (
  exists (select 1 from public.matches m where m.id = match_id and m.motm_vote_open)
);
create policy "admin votes" on public.motm_votes for delete using (public.is_admin());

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

-- ---------- Les votes ne dévoilent pas l'identifiant du téléphone ----------
revoke select on public.motm_votes from anon, authenticated;
grant select (id, match_id, player_id, created_at) on public.motm_votes to anon, authenticated;

-- ---------- Équipe de la semaine (fives) ----------
create table public.weekly_teams (
  id uuid primary key default gen_random_uuid(),
  date timestamptz not null default now(),
  title text,
  location text,
  players jsonb not null default '[]'::jsonb,  -- [{ "name": "...", "note": "..." }] x5 : GB, DEF, DEF, ATT, ATT
  star_index int check (star_index between 0 and 4),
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

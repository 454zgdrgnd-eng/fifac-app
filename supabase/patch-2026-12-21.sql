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

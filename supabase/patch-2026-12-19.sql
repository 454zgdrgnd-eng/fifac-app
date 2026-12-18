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

-- FIFAC · mise à jour du 17 décembre 2026 (à coller une fois dans Supabase → SQL Editor → Run)

-- 1. Notifs joueur / gardien du mois : ouvrent la page Joueurs du mois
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


-- 2. Ahmad et Ali : « Sbeyti » devient « Sbeity » partout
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

-- 3. Équipe de la semaine : plus de message perso, seulement l'annonce pour tous
create or replace function public.trg_weekly() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.send_push('⭐ TOTW : VOICI L''ÉQUIPE DE LA SEMAINE',
    'Les 6 meilleurs du five sont connus, remplaçant compris. T''en fais partie ? 👀',
    jsonb_build_object('url', '/equipe-semaine'));
  return new;
end $$;

-- 4. Paiement : Revolut, Wero, virement et « J'ai payé »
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

-- 5. Fin de saison : Team of the Year, Ballon d'Or, Main d'or, Soulier d'or (validés par le Président)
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


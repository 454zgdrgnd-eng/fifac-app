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

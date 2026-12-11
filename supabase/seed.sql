-- =====================================================================
--  Données de départ FIFAC : palmarès réel (site FIFAC) + événements à venir
--  À coller dans Supabase > SQL Editor APRÈS schema.sql
-- =====================================================================

do $$
declare t uuid; w uuid; f uuid; o uuid; p uuid; m uuid;
begin
  -- Coupe du Monde FIFAC 1re édition
  insert into public.tournaments (name, edition, date, location, referees, description, status, registrations_open, price)
  values ('Coupe du Monde FIFAC', '1re édition', '2023-02-12 00:00:00+01', 'La Courneuve', null, null, 'termine', false, null) returning id into t;
  insert into public.teams (tournament_id, name, group_name, color) values (t, 'FC Habibi Khayé', '🏆 Vainqueur', '#D6A65E') returning id into w;
  update public.tournaments set winner_team_id = w where id = t;
  insert into public.players (team_id, name) values (w, 'Ali Mada');
  insert into public.players (team_id, name) values (w, 'Momo El Motaleb');
  insert into public.players (team_id, name) values (w, 'Abdelghani Sbai');
  insert into public.players (team_id, name) values (w, 'Yous Ismael');
  insert into public.players (team_id, name) values (w, 'Hussein Taleb');
  insert into public.players (team_id, name) values (w, 'Jad Fahda');
  insert into public.players (team_id, name) values (w, 'Ali Fahda');
  o := null;
  if o is null then insert into public.teams (tournament_id, name, color) values (t, 'Autres joueurs récompensés', '#6B645A') returning id into o; end if;
  select id into p from public.players where team_id = o and name = 'Rayan Wehbi' limit 1;
  if p is null then insert into public.players (team_id, name) values (o, 'Rayan Wehbi') returning id into p; end if;
  insert into public.awards (tournament_id, category, player_id) values (t, 'soulier_or', p) on conflict do nothing;
  p := null;
  if o is null then insert into public.teams (tournament_id, name, color) values (t, 'Autres joueurs récompensés', '#6B645A') returning id into o; end if;
  select id into p from public.players where team_id = o and name = 'Ahmad Sbeyti' limit 1;
  if p is null then insert into public.players (team_id, name) values (o, 'Ahmad Sbeyti') returning id into p; end if;
  insert into public.awards (tournament_id, category, player_id) values (t, 'mvp_finale', p) on conflict do nothing;
  p := null;
  if o is null then insert into public.teams (tournament_id, name, color) values (t, 'Autres joueurs récompensés', '#6B645A') returning id into o; end if;
  select id into p from public.players where team_id = o and name = 'Ahmad Sbeyti' limit 1;
  if p is null then insert into public.players (team_id, name) values (o, 'Ahmad Sbeyti') returning id into p; end if;
  insert into public.awards (tournament_id, category, player_id) values (t, 'meilleur_passeur', p) on conflict do nothing;
  p := null;
  if o is null then insert into public.teams (tournament_id, name, color) values (t, 'Autres joueurs récompensés', '#6B645A') returning id into o; end if;
  select id into p from public.players where team_id = o and name = 'Brayan Mortada' limit 1;
  if p is null then insert into public.players (team_id, name) values (o, 'Brayan Mortada') returning id into p; end if;
  insert into public.awards (tournament_id, category, player_id) values (t, 'meilleur_gardien', p) on conflict do nothing;
  p := null;
  -- Coupe du Monde FIFAC 2e édition
  insert into public.tournaments (name, edition, date, location, referees, description, status, registrations_open, price)
  values ('Coupe du Monde FIFAC', '2e édition', '2023-06-11 00:00:00+01', null, null, null, 'termine', false, null) returning id into t;
  insert into public.teams (tournament_id, name, group_name, color) values (t, 'FC Abattoir', '🏆 Vainqueur', '#D6A65E') returning id into w;
  update public.tournaments set winner_team_id = w where id = t;
  insert into public.players (team_id, name) values (w, 'Momo Farhat');
  insert into public.players (team_id, name) values (w, 'Jad Kataya');
  insert into public.players (team_id, name) values (w, 'Hady Halaoui');
  insert into public.players (team_id, name) values (w, 'Mehdi Neffati');
  insert into public.players (team_id, name) values (w, 'Momo Hmede');
  o := null;
  if o is null then insert into public.teams (tournament_id, name, color) values (t, 'Autres joueurs récompensés', '#6B645A') returning id into o; end if;
  select id into p from public.players where team_id = o and name = 'Rayan Wehbi' limit 1;
  if p is null then insert into public.players (team_id, name) values (o, 'Rayan Wehbi') returning id into p; end if;
  insert into public.awards (tournament_id, category, player_id) values (t, 'soulier_or', p) on conflict do nothing;
  p := null;
  select id into p from public.players where team_id = w and name = 'Hady Halaoui' limit 1;
  insert into public.awards (tournament_id, category, player_id) values (t, 'meilleur_gardien', p) on conflict do nothing;
  p := null;
  select id into p from public.players where team_id = w and name = 'Mehdi Neffati' limit 1;
  insert into public.awards (tournament_id, category, player_id) values (t, 'mvp_finale', p) on conflict do nothing;
  p := null;
  -- Coupe du Monde FIFAC 3e édition
  insert into public.tournaments (name, edition, date, location, referees, description, status, registrations_open, price)
  values ('Coupe du Monde FIFAC', '3e édition', '2024-06-02 00:00:00+01', null, null, null, 'termine', false, null) returning id into t;
  insert into public.teams (tournament_id, name, group_name, color) values (t, 'Les Invincibles', '🏆 Vainqueur', '#D6A65E') returning id into w;
  update public.tournaments set winner_team_id = w where id = t;
  insert into public.players (team_id, name) values (w, 'Hady Halaoui');
  insert into public.players (team_id, name) values (w, 'Ali Lajoie');
  insert into public.players (team_id, name) values (w, 'Mohamed Baiz');
  insert into public.players (team_id, name) values (w, 'Ahmad Sbeyti');
  o := null;
  select id into p from public.players where team_id = w and name = 'Hady Halaoui' limit 1;
  insert into public.awards (tournament_id, category, player_id) values (t, 'meilleur_gardien', p) on conflict do nothing;
  p := null;
  select id into p from public.players where team_id = w and name = 'Hady Halaoui' limit 1;
  insert into public.awards (tournament_id, category, player_id) values (t, 'mvp_finale', p) on conflict do nothing;
  p := null;
  if o is null then insert into public.teams (tournament_id, name, color) values (t, 'Autres joueurs récompensés', '#6B645A') returning id into o; end if;
  select id into p from public.players where team_id = o and name = 'Rayan Wehbi' limit 1;
  if p is null then insert into public.players (team_id, name) values (o, 'Rayan Wehbi') returning id into p; end if;
  insert into public.awards (tournament_id, category, player_id) values (t, 'soulier_or', p) on conflict do nothing;
  p := null;
  if o is null then insert into public.teams (tournament_id, name, color) values (t, 'Autres joueurs récompensés', '#6B645A') returning id into o; end if;
  select id into p from public.players where team_id = o and name = 'Jad Kataya' limit 1;
  if p is null then insert into public.players (team_id, name) values (o, 'Jad Kataya') returning id into p; end if;
  insert into public.awards (tournament_id, category, player_id) values (t, 'meilleur_passeur', p) on conflict do nothing;
  p := null;
  -- Coupe du Monde FIFAC 4e édition
  insert into public.tournaments (name, edition, date, location, referees, description, status, registrations_open, price)
  values ('Coupe du Monde FIFAC', '4e édition', '2025-03-15 00:00:00+01', null, null, null, 'termine', false, null) returning id into t;
  insert into public.teams (tournament_id, name, group_name, color) values (t, 'FC Assal', '🏆 Vainqueur', '#D6A65E') returning id into w;
  update public.tournaments set winner_team_id = w where id = t;
  insert into public.players (team_id, name) values (w, 'Rayan Wehbi');
  insert into public.players (team_id, name) values (w, 'Hady Halaoui');
  insert into public.players (team_id, name) values (w, 'Mehdi Halaoui');
  insert into public.players (team_id, name) values (w, 'Maxime Boutari');
  insert into public.players (team_id, name) values (w, 'Jawad Kataya');
  insert into public.players (team_id, name) values (w, 'Rami Hamdan');
  o := null;
  if o is null then insert into public.teams (tournament_id, name, color) values (t, 'Autres joueurs récompensés', '#6B645A') returning id into o; end if;
  select id into p from public.players where team_id = o and name = 'Ali Fahda' limit 1;
  if p is null then insert into public.players (team_id, name) values (o, 'Ali Fahda') returning id into p; end if;
  insert into public.awards (tournament_id, category, player_id) values (t, 'soulier_or', p) on conflict do nothing;
  p := null;
  select id into p from public.players where team_id = w and name = 'Hady Halaoui' limit 1;
  insert into public.awards (tournament_id, category, player_id) values (t, 'meilleur_gardien', p) on conflict do nothing;
  p := null;
  select id into p from public.players where team_id = w and name = 'Maxime Boutari' limit 1;
  insert into public.awards (tournament_id, category, player_id) values (t, 'mvp_finale', p) on conflict do nothing;
  p := null;
  -- Ligue des Champions FIFAC 1re édition
  insert into public.tournaments (name, edition, date, location, referees, description, status, registrations_open, price)
  values ('Ligue des Champions FIFAC', '1re édition', '2025-05-01 00:00:00+01', null, null, null, 'termine', false, null) returning id into t;
  insert into public.teams (tournament_id, name, group_name, color) values (t, 'Mash''Allahstars', '🏆 Vainqueur', '#D6A65E') returning id into w;
  update public.tournaments set winner_team_id = w where id = t;
  insert into public.players (team_id, name) values (w, 'Ramazan');
  insert into public.players (team_id, name) values (w, 'Rayan Wehbi');
  insert into public.players (team_id, name) values (w, 'Momo Farhat');
  insert into public.players (team_id, name) values (w, 'Imad Koaik');
  insert into public.players (team_id, name) values (w, 'Jad Fahda');
  insert into public.players (team_id, name) values (w, 'Rida Nassar');
  o := null;
  select id into p from public.players where team_id = w and name = 'Momo Farhat' limit 1;
  insert into public.awards (tournament_id, category, player_id) values (t, 'mvp_finale', p) on conflict do nothing;
  p := null;
  -- Coupe du Monde FIFAC 5e édition
  insert into public.tournaments (name, edition, date, location, referees, description, status, registrations_open, price)
  values ('Coupe du Monde FIFAC', '5e édition', '2026-02-28 00:00:00+01', null, null, null, 'termine', false, null) returning id into t;
  insert into public.teams (tournament_id, name, group_name, color) values (t, 'L''arbalète', '🏆 Vainqueur', '#D6A65E') returning id into w;
  update public.tournaments set winner_team_id = w where id = t;
  insert into public.players (team_id, name) values (w, 'Rayan Wehbi');
  insert into public.players (team_id, name) values (w, 'Imad Koaik');
  insert into public.players (team_id, name) values (w, 'Momo Farhat');
  insert into public.players (team_id, name) values (w, 'Jad Fahda');
  insert into public.players (team_id, name) values (w, 'Hossein Koaik');
  o := null;
  select id into p from public.players where team_id = w and name = 'Hossein Koaik' limit 1;
  insert into public.awards (tournament_id, category, player_id) values (t, 'soulier_or', p) on conflict do nothing;
  p := null;
  if o is null then insert into public.teams (tournament_id, name, color) values (t, 'Autres joueurs récompensés', '#6B645A') returning id into o; end if;
  select id into p from public.players where team_id = o and name = 'Brayan Mortada' limit 1;
  if p is null then insert into public.players (team_id, name) values (o, 'Brayan Mortada') returning id into p; end if;
  insert into public.awards (tournament_id, category, player_id) values (t, 'meilleur_gardien', p) on conflict do nothing;
  p := null;
  select id into p from public.players where team_id = w and name = 'Rayan Wehbi' limit 1;
  insert into public.awards (tournament_id, category, player_id) values (t, 'mvp_finale', p) on conflict do nothing;
  p := null;
  if o is null then insert into public.teams (tournament_id, name, color) values (t, 'Autres joueurs récompensés', '#6B645A') returning id into o; end if;
  select id into p from public.players where team_id = o and name = 'Ahmad Sbeyti' limit 1;
  if p is null then insert into public.players (team_id, name) values (o, 'Ahmad Sbeyti') returning id into p; end if;
  insert into public.awards (tournament_id, category, player_id) values (t, 'meilleur_defenseur', p) on conflict do nothing;
  p := null;
  -- 8 contre 8 1re édition
  insert into public.tournaments (name, edition, date, location, referees, description, status, registrations_open, price)
  values ('8 contre 8', '1re édition', '2026-06-06 00:00:00+01', null, null, null, 'termine', false, null) returning id into t;
  insert into public.teams (tournament_id, name, group_name, color) values (t, 'L''équipe de coach Rayan', '🏆 Vainqueur', '#D6A65E') returning id into w;
  update public.tournaments set winner_team_id = w where id = t;
  insert into public.players (team_id, name) values (w, 'Hady Halaoui');
  insert into public.players (team_id, name) values (w, 'Sajed Wehbi');
  insert into public.players (team_id, name) values (w, 'Jawad Kataya');
  insert into public.players (team_id, name) values (w, 'Dany Assaf');
  insert into public.players (team_id, name) values (w, 'Bilal Reda');
  insert into public.players (team_id, name) values (w, 'Roda Mohsen');
  insert into public.players (team_id, name) values (w, 'Maxime Boutari');
  insert into public.players (team_id, name) values (w, 'Momo Farhat');
  insert into public.players (team_id, name) values (w, 'Ali Fahda');
  insert into public.players (team_id, name) values (w, 'Rami Chiri');
  insert into public.players (team_id, name) values (w, 'Hady Jaber');
  insert into public.players (team_id, name) values (w, 'Daniel Abass');
  insert into public.players (team_id, name) values (w, 'Nadir Lajoie');
  insert into public.players (team_id, name) values (w, 'Ibrahim Vert');
  insert into public.players (team_id, name) values (w, 'Ramazan');
  o := null;
  if o is null then insert into public.teams (tournament_id, name, color) values (t, 'Autres joueurs récompensés', '#6B645A') returning id into o; end if;
  select id into p from public.players where team_id = o and name = 'Rayan Wehbi' limit 1;
  if p is null then insert into public.players (team_id, name) values (o, 'Rayan Wehbi') returning id into p; end if;
  insert into public.awards (tournament_id, category, player_id) values (t, 'meilleur_coach', p) on conflict do nothing;
  p := null;
  -- Coupe du Monde FIFAC 6e édition
  insert into public.tournaments (name, edition, date, location, referees, description, status, registrations_open, price)
  values ('Coupe du Monde FIFAC', '6e édition', '2026-12-05 21:00:00+01', 'Paris 18e', 'Bilal Reda, Alexandre Wehbi', null, 'termine', false, '20 €') returning id into t;
  insert into public.teams (tournament_id, name, group_name, color) values (t, 'La DDT', '🏆 Vainqueur', '#D6A65E') returning id into w;
  update public.tournaments set winner_team_id = w where id = t;
  insert into public.players (team_id, name) values (w, 'Ahmad Sbeyti');
  insert into public.players (team_id, name) values (w, 'Ali Sbeyti');
  insert into public.players (team_id, name) values (w, 'Ali Zaiter');
  insert into public.players (team_id, name) values (w, 'Nadir Lajoie');
  insert into public.players (team_id, name) values (w, 'Rayan Zaiter');
  insert into public.players (team_id, name) values (w, 'Zein Monheim');
  insert into public.teams (tournament_id, name, group_name, color) values (t, 'FIFAC Corrompue FC', 'Finaliste', '#A79F92') returning id into f;
  insert into public.matches (tournament_id, home_team_id, away_team_id, stage, home_score, away_score, status, penalties) values (t, w, f, 'Finale', 2, 2, 'termine', '3–1 aux tirs au but') returning id into m;
  o := null;
  select id into p from public.players where team_id = w and name = 'Ahmad Sbeyti' limit 1;
  insert into public.awards (tournament_id, category, player_id) values (t, 'soulier_or', p) on conflict do nothing;
  p := null;
  if o is null then insert into public.teams (tournament_id, name, color) values (t, 'Autres joueurs récompensés', '#6B645A') returning id into o; end if;
  select id into p from public.players where team_id = o and name = 'Jawad Kataya' limit 1;
  if p is null then insert into public.players (team_id, name) values (o, 'Jawad Kataya') returning id into p; end if;
  insert into public.awards (tournament_id, category, player_id) values (t, 'meilleur_defenseur', p) on conflict do nothing;
  p := null;
  if o is null then insert into public.teams (tournament_id, name, color) values (t, 'Autres joueurs récompensés', '#6B645A') returning id into o; end if;
  select id into p from public.players where team_id = o and name = 'Hady Halaoui' limit 1;
  if p is null then insert into public.players (team_id, name) values (o, 'Hady Halaoui') returning id into p; end if;
  insert into public.awards (tournament_id, category, player_id) values (t, 'meilleur_gardien', p) on conflict do nothing;
  p := null;
  select id into p from public.players where team_id = w and name = 'Zein Monheim' limit 1;
  insert into public.awards (tournament_id, category, player_id) values (t, 'mvp_finale', p) on conflict do nothing;
  update public.matches set motm_player_id = p where id = m;
  p := null;
end $$;

insert into public.season_awards (season, title, rank, player_name) values
('2025', 'Ballon d''Or', 1, 'Ali Fahda'),
('2025', 'Ballon d''Or', 2, 'Rayan Wehbi'),
('2025', 'Ballon d''Or', 3, 'Momo Farhat'),
('2025', 'Soulier d''or de la saison', null, 'Rayan Wehbi'),
('2025', 'Meilleur gardien de la saison', null, 'Sajed Wehbi');


-- ---------- Événements à venir ----------
insert into public.tournaments (name, edition, date, location, description, status, registrations_open, price) values
('8 vs 8 : La tactique du Coach', 'Format draft', '2027-01-24 16:00:00+01', 'À définir', 'Format draft : les deux entraîneurs composent leur équipe.', 'a_venir', true, '15 €'),
('Copa Karim', '1re édition', '2027-02-20 00:00:00+01', 'À confirmer',
 'Le tournoi du Ramadan. Iftar tous ensemble à la mosquée, puis le tournoi, puis le suhour ensemble. 6 équipes de 6 joueurs (8 s''il y a plus d''inscrits), avec un ancien par équipe. Barrages et demi-finales en aller-retour.',
 'a_venir', true, null),
('Euro 2027 — Sélection FIFAC', 'Équipe de la communauté', null, null,
 'Repérages depuis la Coupe du Monde pour former l''équipe A et l''équipe B (6 joueurs chacune) qui représenteront la communauté à l''Euro 2027 et au tournoi intercentre.',
 'a_venir', true, null);
update public.tournaments set referees = 'Bilal Reda, Alexandre Wehbi',
  description = '6 équipes, sans coachs, révélées en live sur Foot Sans Filtre. Récompenses : homme du match à chaque rencontre, Soulier d''or, meilleur gardien, meilleur défenseur et MVP de la finale.'
  where name = 'Coupe du Monde FIFAC' and edition = '6e édition';

insert into public.teams (tournament_id, name, color)
select t.id, x.name, x.color from public.tournaments t,
(values ('Les Partisans d''Al-Moustafa', '#30A46C'), ('Les Lions d''Al-Mourtada', '#E5484D'), ('Les Lumières d''Al-Zahra', '#F5D90A'),
        ('Les Chevaliers d''Al-Moujtaba', '#3E63DD'), ('Les Héros d''Al-Hussein', '#8E4EC6'), ('Les Soldats d''Al-Montazar', '#F1F1F1')) as x(name, color)
where t.name = 'Copa Karim';

-- ---------- Journal ----------
insert into public.articles (title, subtitle, body, category, published_at) values
('Le président reste !', 'Coup de théâtre à la FIFAC : le poste avait été déclaré vacant, le président rempile.', E'On le disait sur le départ, le poste de président avait été déclaré vacant… Finalement, le président de la FIFAC reste en poste.\n\nAu programme : la première Copa Karim pendant le Ramadan, la sélection de la communauté pour l''Euro 2027, et le lancement de l''application officielle de la FIFAC.', 'une', '2026-12-11T15:00:00+01:00'),
('La DDT championne du monde !', '6e Coupe du Monde FIFAC : victoire aux tirs au but en finale contre FIFAC Corrompue FC.', E'Finale sous tension à Paris 18e : 2–2 à la fin du temps réglementaire, puis 3–1 aux tirs au but pour La DDT.\n\nLes champions : Ahmad Sbeyti, Ali Sbeyti, Ali Zaiter, Nadir Lajoie, Rayan Zaiter et Zein Monheim.\n\nLes récompenses : Soulier d''or pour Ahmad Sbeyti, meilleur défenseur Jawad Kataya, meilleur gardien Hady Halaoui, et Zein Monheim MVP de la finale.', 'une', '2026-12-06T10:00:00+01:00'),
('Copa Karim : le tournoi du Ramadan', 'Première édition le samedi 20 février 2027. Les inscriptions sont ouvertes.', E'La FIFAC lance la Copa Karim, un nouveau tournoi organisé chaque année pendant le Ramadan, pour rassembler tout le monde.\n\nLe programme : iftar tous ensemble à la mosquée, puis le tournoi, puis le suhour ensemble.\n\nSix équipes de six joueurs : les Partisans d''Al-Moustafa, les Lions d''Al-Mourtada, les Lumières d''Al-Zahra, les Chevaliers d''Al-Moujtaba, les Héros d''Al-Hussein et les Soldats d''Al-Montazar. Un ancien de la génération des Hajj jouera dans chaque équipe.\n\nInscriptions dans l''appli : Plus → Inscriptions.', 'communique', '2026-12-06T22:00:00+01:00'),
('Monétisation Twitch : une grande première', 'La chaîne de la FIFAC débloque la monétisation.', E'C''est officiel depuis le 6 décembre 2026 : la chaîne Twitch de la FIFAC (twitch.tv/lafifac) est monétisée. Une grande première pour la FIFAC.\n\nMerci à tous ceux qui suivent les lives.', 'communique', '2026-12-06T20:00:00+01:00');

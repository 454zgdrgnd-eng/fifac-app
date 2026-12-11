-- =====================================================================
--  Données de départ FIFAC (vraies infos connues en déc. 2026)
--  À coller dans Supabase > SQL Editor APRÈS schema.sql
-- =====================================================================

insert into public.tournaments (name, edition, date, location, referees, description, status, registrations_open) values
('Copa Karim', '1re édition', '2027-02-20 00:00:00+01', 'À confirmer', null,
 'Le tournoi du Ramadan. Iftar tous ensemble à la mosquée, puis le tournoi, puis le suhour ensemble. 6 équipes de 6 joueurs (8 s''il y a plus d''inscrits), avec un ancien par équipe. Barrages et demi-finales en aller-retour.',
 'a_venir', true),
('Euro 2027 — Sélection FIFAC', 'Équipe de la communauté', null, null, null,
 'Repérages depuis la Coupe du Monde pour former l''équipe A et l''équipe B (6 joueurs chacune) qui représenteront la communauté à l''Euro 2027 et au tournoi intercentre.',
 'a_venir', true),
('Coupe du Monde FIFAC', '6e édition', '2026-12-05 21:00:00+01', 'Paris 18e', 'Bilal Reda, Alexandre Wehbi',
 '6 équipes, sans coachs, révélées en live sur Foot Sans Filtre. Récompenses : homme du match à chaque rencontre, Soulier d''or, meilleur gardien, meilleur défenseur et MVP de la finale.',
 'termine', false);

insert into public.teams (tournament_id, name, color)
select t.id, x.name, x.color from public.tournaments t,
(values ('Les Partisans d''Al-Moustafa', '#30A46C'), ('Les Lions d''Al-Mourtada', '#E5484D'), ('Les Lumières d''Al-Zahra', '#F5D90A'),
        ('Les Chevaliers d''Al-Moujtaba', '#3E63DD'), ('Les Héros d''Al-Hussein', '#8E4EC6'), ('Les Soldats d''Al-Montazar', '#F1F1F1')) as x(name, color)
where t.name = 'Copa Karim';

insert into public.articles (title, subtitle, body, category, published_at) values
('Le président reste !', 'Coup de théâtre à la FIFAC : le poste avait été déclaré vacant, le président rempile.',
 E'On le disait sur le départ, le poste de président avait été déclaré vacant… Finalement, le président de la FIFAC reste en poste.\n\nAu programme : la première Copa Karim pendant le Ramadan, la sélection de la communauté pour l''Euro 2027, et le lancement de l''application officielle de la FIFAC.',
 'une', '2026-12-11 15:00:00+01'),
('Copa Karim : le tournoi du Ramadan', 'Première édition le samedi 20 février 2027. Les inscriptions sont ouvertes.',
 E'La FIFAC lance la Copa Karim, un nouveau tournoi organisé chaque année pendant le Ramadan, pour rassembler tout le monde.\n\nLe programme : iftar tous ensemble à la mosquée, puis le tournoi, puis le suhour ensemble.\n\nSix équipes de six joueurs : les Partisans d''Al-Moustafa, les Lions d''Al-Mourtada, les Lumières d''Al-Zahra, les Chevaliers d''Al-Moujtaba, les Héros d''Al-Hussein et les Soldats d''Al-Montazar. Un ancien de la génération des Hajj jouera dans chaque équipe.\n\nInscriptions dans l''appli : Plus → Inscriptions.',
 'communique', '2026-12-06 22:00:00+01'),
('Monétisation Twitch : une grande première', 'La chaîne de la FIFAC débloque la monétisation.',
 E'C''est officiel depuis le 6 décembre 2026 : la chaîne Twitch de la FIFAC (twitch.tv/lafifac) est monétisée. Une grande première pour la FIFAC.\n\nMerci à tous ceux qui suivent les lives.',
 'communique', '2026-12-06 20:00:00+01');

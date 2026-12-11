/**
 * VRAIES données FIFAC connues à ce jour (déc. 2026).
 * Tout ce qui n'est pas encore connu (joueurs, résultats, palmarès) est laissé vide :
 * il se remplit depuis l'espace président, ou dans `supabase/seed.sql`.
 */
import type { DemoDb } from './demo-data';
import type { Article, Team, Tournament } from './types';

export function createRealDb(): DemoDb {
  const tournaments: Tournament[] = [
    {
      id: 't-copa1',
      name: 'Copa Karim',
      edition: '1re édition',
      date: '2027-02-20T00:00:00+01:00',
      location: 'À confirmer',
      referees: null,
      description:
        "Le tournoi du Ramadan. Iftar tous ensemble à la mosquée, puis le tournoi, puis le suhour ensemble. 6 équipes de 6 joueurs (8 s'il y a plus d'inscrits), avec un ancien par équipe. Barrages et demi-finales en aller-retour.",
      status: 'a_venir',
      registrations_open: true,
      price: null,
    },
    {
      id: 't-euro27',
      name: 'Euro 2027 — Sélection FIFAC',
      edition: 'Équipe de la communauté',
      date: null,
      location: null,
      referees: null,
      description:
        "Repérages depuis la Coupe du Monde pour former l'équipe A et l'équipe B (6 joueurs chacune) qui représenteront la communauté à l'Euro 2027 et au tournoi intercentre.",
      status: 'a_venir',
      registrations_open: true,
      price: null,
    },
    {
      id: 't-cdm6',
      name: 'Coupe du Monde FIFAC',
      edition: '6e édition',
      date: '2026-12-05T21:00:00+01:00',
      location: 'Paris 18e',
      referees: 'Bilal Reda, Alexandre Wehbi',
      description:
        "6 équipes, sans coachs, révélées en live sur Foot Sans Filtre. Récompenses : homme du match à chaque rencontre, Soulier d'or, meilleur gardien, meilleur défenseur et MVP de la finale.",
      status: 'termine',
      registrations_open: false,
      price: null,
    },
  ];

  const copaTeams: Team[] = [
    ["Les Partisans d'Al-Moustafa", '#30A46C'],
    ["Les Lions d'Al-Mourtada", '#E5484D'],
    ["Les Lumières d'Al-Zahra", '#F5D90A'],
    ["Les Chevaliers d'Al-Moujtaba", '#3E63DD'],
    ["Les Héros d'Al-Hussein", '#8E4EC6'],
    ["Les Soldats d'Al-Montazar", '#F1F1F1'],
  ].map(([name, color], i) => ({ id: `copa-team-${i}`, tournament_id: 't-copa1', name, group_name: null, color }));

  const articles: Article[] = [
    {
      id: 'art-president',
      title: 'Le président reste !',
      subtitle: 'Coup de théâtre à la FIFAC : le poste avait été déclaré vacant, le président rempile.',
      body:
        "On le disait sur le départ, le poste de président avait été déclaré vacant… Finalement, le président de la FIFAC reste en poste.\n\nAu programme : la première Copa Karim pendant le Ramadan, la sélection de la communauté pour l'Euro 2027, et le lancement de l'application officielle de la FIFAC.",
      category: 'une',
      published_at: '2026-12-11T15:00:00+01:00',
    },
    {
      id: 'art-copa',
      title: 'Copa Karim : le tournoi du Ramadan',
      subtitle: 'Première édition le samedi 20 février 2027. Les inscriptions sont ouvertes.',
      body:
        "La FIFAC lance la Copa Karim, un nouveau tournoi organisé chaque année pendant le Ramadan, pour rassembler tout le monde.\n\nLe programme : iftar tous ensemble à la mosquée, puis le tournoi, puis le suhour ensemble.\n\nSix équipes de six joueurs : les Partisans d'Al-Moustafa, les Lions d'Al-Mourtada, les Lumières d'Al-Zahra, les Chevaliers d'Al-Moujtaba, les Héros d'Al-Hussein et les Soldats d'Al-Montazar. Un ancien de la génération des Hajj jouera dans chaque équipe.\n\nInscriptions dans l'appli : Plus → Inscriptions.",
      category: 'communique',
      published_at: '2026-12-06T22:00:00+01:00',
    },
    {
      id: 'art-twitch',
      title: 'Monétisation Twitch : une grande première',
      subtitle: 'La chaîne de la FIFAC débloque la monétisation.',
      body:
        "C'est officiel depuis le 6 décembre 2026 : la chaîne Twitch de la FIFAC (twitch.tv/lafifac) est monétisée. Une grande première pour la FIFAC.\n\nMerci à tous ceux qui suivent les lives.",
      category: 'communique',
      published_at: '2026-12-06T20:00:00+01:00',
    },
  ];

  return {
    tournaments,
    teams: copaTeams,
    players: [],
    matches: [],
    goals: [],
    awards: [],
    articles,
    registrations: [],
    motm_votes: [],
    weekly_teams: [],
    profiles: [],
    profile_identities: [],
    profile_legacy: [],
    article_likes: [],
    article_comments: [],
    comment_reports: [],
    tournament_referees: [],
    admins: [],
    fives: [],
    five_signups: [],
    five_payments: [],
    five_ratings: [],
    predictions: [],
    manager_leagues: [],
    manager_members: [],
    manager_bids: [],
    manager_squads: [],
    manager_lineups: [],
  };
}

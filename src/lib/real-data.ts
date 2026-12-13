/**
 * VRAIES données FIFAC : palmarès repris du site FIFAC (CDM 1 à 6, LDC 1, 8 contre 8,
 * Ballon d'Or 2025) + événements et communiqués connus (déc. 2026).
 * La CDM 6 est complète (17 matchs, buteurs, hommes du match) grâce à la feuille « CDM 6 Live ».
 * Pour les éditions précédentes, seuls les vainqueurs, leurs joueurs et les récompenses sont connus.
 */
import { buildCdm6 } from './cdm6-data';
import type { DemoDb } from './demo-data';
import type { Article, Award, AwardCategory, Goal, Match, Player, SeasonAward, Team, Tournament } from './types';

interface Edition {
  id: string;
  name: string;
  edition: string;
  date: string; // AAAA-MM-JJ
  location?: string;
  winner: string;
  finalist?: string;
  final?: { home: number; away: number; penalties?: string };
  players: string[]; // joueurs de l'équipe victorieuse
  awards: [AwardCategory, string][];
  price?: string;
}

export const EDITIONS: Edition[] = [
  {
    id: 'cdm1', name: 'Coupe du Monde FIFAC', edition: '1re édition', date: '2023-02-12', location: 'La Courneuve',
    winner: 'FC Habibi Khayé',
    players: ['Ali Mada', 'Momo El Motaleb', 'Abdelghani Sbai', 'Yous Ismael', 'Hussein Taleb', 'Jad Fahda', 'Ali Fahda'],
    awards: [['soulier_or', 'Rayan Wehbi'], ['mvp_finale', 'Ahmad Sbeyti'], ['meilleur_passeur', 'Ahmad Sbeyti'], ['meilleur_gardien', 'Brayan Mortada']],
  },
  {
    id: 'cdm2', name: 'Coupe du Monde FIFAC', edition: '2e édition', date: '2023-06-11',
    winner: 'FC Abattoir',
    players: ['Momo Farhat', 'Jad Kataya', 'Hady Halaoui', 'Mehdi Neffati', 'Momo Hmede'],
    awards: [['soulier_or', 'Rayan Wehbi'], ['meilleur_gardien', 'Hady Halaoui'], ['mvp_finale', 'Mehdi Neffati']],
  },
  {
    id: 'cdm3', name: 'Coupe du Monde FIFAC', edition: '3e édition', date: '2024-06-02',
    winner: 'Les Invincibles',
    players: ['Hady Halaoui', 'Ali Lajoie', 'Mohamed Baiz', 'Ahmad Sbeyti'],
    awards: [['meilleur_gardien', 'Hady Halaoui'], ['mvp_finale', 'Hady Halaoui'], ['soulier_or', 'Rayan Wehbi'], ['meilleur_passeur', 'Jad Kataya']],
  },
  {
    id: 'cdm4', name: 'Coupe du Monde FIFAC', edition: '4e édition', date: '2025-03-15',
    winner: 'FC Assal',
    players: ['Rayan Wehbi', 'Hady Halaoui', 'Mehdi Halaoui', 'Maxime Boutari', 'Jawad Kataya', 'Rami Hamdan'],
    awards: [['soulier_or', 'Ali Fahda'], ['meilleur_gardien', 'Hady Halaoui'], ['mvp_finale', 'Maxime Boutari']],
  },
  {
    id: 'ldc1', name: 'Ligue des Champions FIFAC', edition: '1re édition', date: '2025-05-01',
    winner: "Mash'Allahstars",
    players: ['Ramazan', 'Rayan Wehbi', 'Momo Farhat', 'Imad Koaik', 'Jad Fahda', 'Rida Nassar'],
    awards: [['mvp_finale', 'Momo Farhat']],
  },
  {
    id: 'cdm5', name: 'Coupe du Monde FIFAC', edition: '5e édition', date: '2026-02-28',
    winner: "L'arbalète",
    players: ['Rayan Wehbi', 'Imad Koaik', 'Momo Farhat', 'Jad Fahda', 'Hossein Koaik'],
    awards: [['soulier_or', 'Hossein Koaik'], ['meilleur_gardien', 'Brayan Mortada'], ['mvp_finale', 'Rayan Wehbi'], ['meilleur_defenseur', 'Ahmad Sbeyti']],
  },
  {
    id: 'huit1', name: '8 contre 8', edition: '1re édition', date: '2026-06-06',
    winner: "L'équipe de coach Rayan",
    players: ['Hady Halaoui', 'Sajed Wehbi', 'Jawad Kataya', 'Dany Assaf', 'Bilal Reda', 'Roda Mohsen', 'Maxime Boutari', 'Momo Farhat', 'Ali Fahda', 'Rami Chiri', 'Hady Jaber', 'Daniel Abass', 'Nadir Lajoie', 'Ibrahim Vert', 'Ramazan'],
    awards: [['meilleur_coach', 'Rayan Wehbi']],
  },
  {
    id: 'cdm6', name: 'Coupe du Monde FIFAC', edition: '6e édition', date: '2026-12-05', location: 'Paris 18e', price: '20 €',
    winner: 'La DDT', finalist: 'FIFAC Corrompue FC', final: { home: 2, away: 2, penalties: '3–1 aux tirs au but' },
    players: ['Ahmad Sbeyti', 'Ali Sbeyti', 'Ali Zaiter', 'Nadir Lajoie', 'Rayan Zaiter', 'Zein Monheim'],
    awards: [['soulier_or', 'Ahmad Sbeyti'], ['meilleur_defenseur', 'Jawad Kataya'], ['meilleur_gardien', 'Hady Halaoui'], ['mvp_finale', 'Zein Monheim']],
  },
];

export const SEASON_AWARDS: Omit<SeasonAward, 'id'>[] = [
  { season: '2025', title: "Ballon d'Or", rank: 1, player_name: 'Ali Fahda' },
  { season: '2025', title: "Ballon d'Or", rank: 2, player_name: 'Rayan Wehbi' },
  { season: '2025', title: "Ballon d'Or", rank: 3, player_name: 'Momo Farhat' },
  { season: '2025', title: "Soulier d'or de la saison", rank: null, player_name: 'Rayan Wehbi' },
  { season: '2025', title: 'Meilleur gardien de la saison', rank: null, player_name: 'Sajed Wehbi' },
];

const CDM6_DESC =
  "6 équipes, sans coachs, révélées en live sur Foot Sans Filtre. Récompenses : homme du match à chaque rencontre, Soulier d'or, meilleur gardien, meilleur défenseur et MVP de la finale.";

export function createRealDb(): DemoDb {
  const tournaments: Tournament[] = [];
  const teams: Team[] = [];
  const players: Player[] = [];
  const matches: Match[] = [];
  const awards: Award[] = [];

  const goals: Goal[] = [];
  const cdm6 = buildCdm6();

  EDITIONS.forEach((ed) => {
    if (ed.id === 'cdm6') {
      tournaments.push({
        id: 't-cdm6',
        name: ed.name,
        edition: ed.edition,
        date: `${ed.date}T21:00:00+01:00`,
        location: ed.location ?? null,
        referees: 'Bilal Reda, Alexandre Wehbi',
        description: CDM6_DESC,
        status: 'termine',
        registrations_open: false,
        price: ed.price ?? null,
        winner_team_id: cdm6.winnerTeamId,
      });
      teams.push(...cdm6.teams);
      players.push(...cdm6.players);
      matches.push(...cdm6.matches);
      goals.push(...cdm6.goals);
      awards.push(...cdm6.awards);
      return;
    }
    const winnerId = `${ed.id}-winner`;
    tournaments.push({
      id: `t-${ed.id}`,
      name: ed.name,
      edition: ed.edition,
      date: `${ed.date}T${ed.id === 'cdm6' ? '21:00' : '00:00'}:00+01:00`,
      location: ed.location ?? null,
      referees: ed.id === 'cdm6' ? 'Bilal Reda, Alexandre Wehbi' : null,
      description: ed.id === 'cdm6' ? CDM6_DESC : null,
      status: 'termine',
      registrations_open: false,
      price: ed.price ?? null,
      winner_team_id: winnerId,
    });
    teams.push({ id: winnerId, tournament_id: `t-${ed.id}`, name: ed.winner, group_name: '🏆 Vainqueur', color: '#D6A65E' });
    ed.players.forEach((name, i) => players.push({ id: `${ed.id}-p${i}`, team_id: winnerId, name, number: null, position: null }));

    if (ed.finalist) {
      const fid = `${ed.id}-finalist`;
      teams.push({ id: fid, tournament_id: `t-${ed.id}`, name: ed.finalist, group_name: 'Finaliste', color: '#A79F92' });
      if (ed.final) {
        matches.push({
          id: `${ed.id}-final`,
          tournament_id: `t-${ed.id}`,
          home_team_id: winnerId,
          away_team_id: fid,
          stage: 'Finale',
          kickoff: null,
          home_score: ed.final.home,
          away_score: ed.final.away,
          status: 'termine',
          motm_player_id: null,
          penalties: ed.final.penalties ?? null,
        });
      }
    }

    // Récompenses : joueur de l'équipe vainqueur, sinon dans « Autres joueurs récompensés »
    const othersId = `${ed.id}-others`;
    ed.awards.forEach(([cat, name], i) => {
      let p = players.find((x) => x.team_id === winnerId && x.name === name);
      if (!p) {
        if (!teams.some((t) => t.id === othersId)) {
          teams.push({ id: othersId, tournament_id: `t-${ed.id}`, name: 'Autres joueurs récompensés', group_name: null, color: '#6B645A' });
        }
        p = players.find((x) => x.team_id === othersId && x.name === name);
        if (!p) {
          p = { id: `${ed.id}-o${i}`, team_id: othersId, name, number: null, position: null };
          players.push(p);
        }
      }
      awards.push({ id: `${ed.id}-a${i}`, tournament_id: `t-${ed.id}`, category: cat, player_id: p.id });
      if (cat === 'mvp_finale') {
        const fm = matches.find((m) => m.id === `${ed.id}-final`);
        if (fm) fm.motm_player_id = p.id;
      }
    });
  });

  // Événements à venir
  tournaments.push(
    {
      id: 't-tactique',
      name: '8 vs 8 : La tactique du Coach',
      edition: 'Format draft',
      date: '2027-01-24T16:00:00+01:00',
      location: 'À définir',
      referees: null,
      description: 'Format draft : les deux entraîneurs composent leur équipe.',
      status: 'a_venir',
      registrations_open: true,
      price: '15 €',
    },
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
  );
  [
    ["Les Partisans d'Al-Moustafa", '#30A46C'],
    ["Les Lions d'Al-Mourtada", '#E5484D'],
    ["Les Lumières d'Al-Zahra", '#F5D90A'],
    ["Les Chevaliers d'Al-Moujtaba", '#3E63DD'],
    ["Les Héros d'Al-Hussein", '#8E4EC6'],
    ["Les Soldats d'Al-Montazar", '#F1F1F1'],
  ].forEach(([name, color], i) => teams.push({ id: `copa-team-${i}`, tournament_id: 't-copa1', name, group_name: null, color }));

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
      id: 'art-cdm6',
      title: 'La DDT championne du monde !',
      subtitle: '6e Coupe du Monde FIFAC : victoire aux tirs au but en finale contre FIFAC Corrompue FC.',
      body:
        "Finale sous tension à Paris 18e : 2–2 à la fin du temps réglementaire, puis 3–1 aux tirs au but pour La DDT.\n\nLes champions : Ahmad Sbeyti, Ali Sbeyti, Ali Zaiter, Nadir Lajoie, Rayan Zaiter et Zein Monheim.\n\nLes récompenses : Soulier d'or pour Ahmad Sbeyti, meilleur défenseur Jawad Kataya, meilleur gardien Hady Halaoui, et Zein Monheim MVP de la finale.",
      category: 'une',
      published_at: '2026-12-06T10:00:00+01:00',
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
    teams,
    players,
    matches,
    goals,
    awards,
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
    season_awards: SEASON_AWARDS.map((s, i) => ({ id: `sa-${i}`, ...s })),
    player_stats: cdm6.player_stats,
    match_private: [],
    photos: [],
    photo_likes: [],
    photo_comments: [],
    photo_reports: [],
    members: [],
    app_settings: [{ id: '1', invite_code: 'FIFAC2027' }],
    monthly_awards: [],
  };
}

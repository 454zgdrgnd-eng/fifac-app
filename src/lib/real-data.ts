/**
 * VRAIES données FIFAC : palmarès repris du site FIFAC (CDM 1 à 6, LDC 1, 8 contre 8,
 * Ballon d'Or 2025) + événements et communiqués connus (déc. 2026).
 * La CDM 6 est complète (17 matchs, buteurs, hommes du match) grâce à la feuille « CDM 6 Live ».
 * Pour les éditions précédentes, seuls les vainqueurs, leurs joueurs et les récompenses sont connus.
 */
import { buildCdm6 } from './cdm6-data';
import { DEFAULT_CARD_TYPES, type DemoDb } from './demo-data';
import type { Article, Award, AwardCategory, Goal, Match, Player, Registration, SeasonAward, Team, Tournament } from './types';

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
    id: 'cdm1',
    name: 'Coupe du Monde FIFAC',
    edition: '1re édition',
    date: '2023-02-12',
    location: 'La Courneuve',
    winner: 'FC Habibi Khayé',
    players: ['Ali Mada', 'Momo El Motaleb', 'Abdelghani Sbai', 'Yous Ismael', 'Hussein Taleb', 'Jad Fahda', 'Ali Fahda'],
    awards: [
      ['soulier_or', 'Rayan Wehbi'],
      ['mvp_finale', 'Ahmad Sbeity'],
      ['meilleur_passeur', 'Ahmad Sbeity'],
      ['meilleur_gardien', 'Brayan Mortada'],
    ],
  },
  {
    id: 'cdm2',
    name: 'Coupe du Monde FIFAC',
    edition: '2e édition',
    date: '2023-06-11',
    winner: 'FC Abattoir',
    players: ['Mohamed Farhat', 'Jad Kataya', 'Hady Halaoui', 'Mehdi Neffati', 'Momo Hmede'],
    awards: [
      ['soulier_or', 'Rayan Wehbi'],
      ['meilleur_gardien', 'Hady Halaoui'],
      ['mvp_finale', 'Mehdi Neffati'],
    ],
  },
  {
    id: 'cdm3',
    name: 'Coupe du Monde FIFAC',
    edition: '3e édition',
    date: '2024-06-02',
    winner: 'Les Invincibles',
    players: ['Hady Halaoui', 'Ali Lajoie', 'Mohamed Baiz', 'Ahmad Sbeity', 'Mohamed Ali Zreik'],
    awards: [
      ['meilleur_gardien', 'Hady Halaoui'],
      ['mvp_finale', 'Hady Halaoui'],
      ['soulier_or', 'Rayan Wehbi'],
      ['meilleur_passeur', 'Jad Kataya'],
    ],
  },
  {
    id: 'cdm4',
    name: 'Coupe du Monde FIFAC',
    edition: '4e édition',
    date: '2025-03-15',
    winner: 'FC Assal',
    players: ['Rayan Wehbi', 'Hady Halaoui', 'Mehdi Halaoui', 'Maxime Boutari', 'Jawad Kataya', 'Rami Hamdan'],
    awards: [
      ['soulier_or', 'Ali Fahda'],
      ['meilleur_gardien', 'Hady Halaoui'],
      ['mvp_finale', 'Maxime Boutari'],
    ],
  },
  {
    id: 'ldc1',
    name: 'Ligue des Champions FIFAC',
    edition: '1re édition',
    date: '2025-05-01',
    winner: "Mash'Allahstars",
    players: ['Ramazan', 'Rayan Wehbi', 'Mohamed Farhat', 'Imad Koaik', 'Jad Fahda', 'Rida Nassar'],
    awards: [['mvp_finale', 'Mohamed Farhat']],
  },
  {
    id: 'cdm5',
    name: 'Coupe du Monde FIFAC',
    edition: '5e édition',
    date: '2026-02-28',
    winner: "L'arbalète",
    players: ['Rayan Wehbi', 'Imad Koaik', 'Mohamed Farhat', 'Jad Fahda', 'Hossein Koaik'],
    awards: [
      ['soulier_or', 'Hossein Koaik'],
      ['meilleur_gardien', 'Brayan Mortada'],
      ['mvp_finale', 'Rayan Wehbi'],
      ['meilleur_defenseur', 'Ahmad Sbeity'],
    ],
  },
  {
    id: 'huit1',
    name: '8 contre 8',
    edition: '1re édition',
    date: '2026-06-06',
    winner: "L'équipe de coach Rayan",
    players: [
      'Hady Halaoui',
      'Sajed Wehbi',
      'Jawad Kataya',
      'Dany Assaf',
      'Bilal Reda',
      'Roda Mohsen',
      'Maxime Boutari',
      'Mohamed Farhat',
      'Ali Fahda',
      'Rami Chiri',
      'Hady Jaber',
      'Daniel Abass',
      'Nadir Lajoie',
      'Ibrahim Vert',
      'Ramazan',
    ],
    awards: [['meilleur_coach', 'Rayan Wehbi']],
  },
  {
    id: 'cdm6',
    name: 'Coupe du Monde FIFAC',
    edition: '6e édition',
    date: '2026-12-05',
    location: 'Paris 18e',
    price: '20 €',
    winner: 'La DDT',
    finalist: 'FIFAC Corrompue FC',
    final: { home: 2, away: 2, penalties: '3–1 aux tirs au but' },
    players: ['Ahmad Sbeity', 'Ali Sbeity', 'Ali Zaiter', 'Nadir Lajoie', 'Rayan Zaiter', 'Zein Monheim'],
    awards: [
      ['soulier_or', 'Ahmad Sbeity'],
      ['meilleur_defenseur', 'Jawad Kataya'],
      ['meilleur_gardien', 'Hady Halaoui'],
      ['mvp_finale', 'Zein Monheim'],
    ],
  },
];

export const SEASON_AWARDS: Omit<SeasonAward, 'id'>[] = [
  { season: '2025', title: "Ballon d'Or", rank: 1, player_name: 'Ali Fahda' },
  { season: '2025', title: "Ballon d'Or", rank: 2, player_name: 'Rayan Wehbi' },
  { season: '2025', title: "Ballon d'Or", rank: 3, player_name: 'Mohamed Farhat' },
  { season: '2025', title: "Soulier d'or de la saison", rank: null, player_name: 'Rayan Wehbi' },
  { season: '2025', title: 'Meilleur gardien de la saison', rank: null, player_name: 'Sajed Wehbi' },
];

const CDM6_DESC =
  "6 équipes, sans coachs, révélées en live sur Foot Sans Filtre. Récompenses : homme du match à chaque rencontre, Soulier d'or, meilleur gardien, meilleur défenseur et MVP de la finale.";

// Inscrits à la Copa Karim (liste des inscriptions FIFAC, sans les téléphones : ils restent hors de l'appli).
// Personne n'a encore payé : le président coche « Payé » dans Espace président → Inscriptions.
const COPA_REGISTRATIONS: Registration[] = [
  {
    id: 'copa-r1',
    tournament_id: 't-copa1',
    full_name: 'Rayan Wehbi',
    phone: '',
    position: 'Attaquant',
    message: null,
    created_at: '2026-12-06T16:08:49Z',
    paid: false,
  },
  {
    id: 'copa-r2',
    tournament_id: 't-copa1',
    full_name: 'Dany Assaf',
    phone: '',
    position: null,
    message: null,
    created_at: '2026-12-06T21:31:04Z',
    paid: false,
  },
  {
    id: 'copa-r3',
    tournament_id: 't-copa1',
    full_name: 'Imad Koaik',
    phone: '',
    position: 'Milieu',
    message: null,
    created_at: '2026-12-06T21:31:10Z',
    paid: false,
  },
  {
    id: 'copa-r4',
    tournament_id: 't-copa1',
    full_name: 'Mohamed Baiz',
    phone: '',
    position: 'Défenseur',
    message: null,
    created_at: '2026-12-06T21:31:19Z',
    paid: false,
  },
  {
    id: 'copa-r5',
    tournament_id: 't-copa1',
    full_name: 'Daniel Bou Hamdan',
    phone: '',
    position: 'Défenseur',
    message: null,
    created_at: '2026-12-06T21:31:24Z',
    paid: false,
  },
  {
    id: 'copa-r6',
    tournament_id: 't-copa1',
    full_name: 'Mohamed Farhat',
    phone: '',
    position: null,
    message: null,
    created_at: '2026-12-06T21:31:32Z',
    paid: false,
  },
  {
    id: 'copa-r7',
    tournament_id: 't-copa1',
    full_name: 'Nadir Lajoie',
    phone: '',
    position: null,
    message: null,
    created_at: '2026-12-06T21:31:36Z',
    paid: false,
  },
  {
    id: 'copa-r8',
    tournament_id: 't-copa1',
    full_name: 'Ahmad Sbeity',
    phone: '',
    position: null,
    message: null,
    created_at: '2026-12-06T21:31:41Z',
    paid: false,
  },
  {
    id: 'copa-r9',
    tournament_id: 't-copa1',
    full_name: 'Jad Fahda',
    phone: '',
    position: 'Défenseur',
    message: null,
    created_at: '2026-12-06T21:31:53Z',
    paid: false,
  },
  {
    id: 'copa-r10',
    tournament_id: 't-copa1',
    full_name: 'Yacine Fer',
    phone: '',
    position: 'Attaquant',
    message: null,
    created_at: '2026-12-06T21:34:27Z',
    paid: false,
  },
  {
    id: 'copa-r11',
    tournament_id: 't-copa1',
    full_name: 'Atef',
    phone: '',
    position: 'Défenseur',
    message: null,
    created_at: '2026-12-06T21:34:32Z',
    paid: false,
  },
  {
    id: 'copa-r12',
    tournament_id: 't-copa1',
    full_name: 'Amer Zbib',
    phone: '',
    position: null,
    message: null,
    created_at: '2026-12-06T21:35:07Z',
    paid: false,
  },
  {
    id: 'copa-r13',
    tournament_id: 't-copa1',
    full_name: 'Rami Chiri',
    phone: '',
    position: 'Milieu',
    message: null,
    created_at: '2026-12-06T21:38:07Z',
    paid: false,
  },
  {
    id: 'copa-r14',
    tournament_id: 't-copa1',
    full_name: 'Hossein Koaik',
    phone: '',
    position: 'Attaquant',
    message: null,
    created_at: '2026-12-06T21:38:20Z',
    paid: false,
  },
  {
    id: 'copa-r15',
    tournament_id: 't-copa1',
    full_name: 'Roda Mehsen',
    phone: '',
    position: null,
    message: null,
    created_at: '2026-12-06T21:39:10Z',
    paid: false,
  },
  {
    id: 'copa-r16',
    tournament_id: 't-copa1',
    full_name: 'Hassan Hobollah',
    phone: '',
    position: null,
    message: null,
    created_at: '2026-12-06T21:39:52Z',
    paid: false,
  },
  {
    id: 'copa-r17',
    tournament_id: 't-copa1',
    full_name: 'Hussein Hobollah',
    phone: '',
    position: null,
    message: null,
    created_at: '2026-12-06T21:39:57Z',
    paid: false,
  },
  {
    id: 'copa-r18',
    tournament_id: 't-copa1',
    full_name: 'Ali Zaiter',
    phone: '',
    position: null,
    message: null,
    created_at: '2026-12-06T21:40:28Z',
    paid: false,
  },
  {
    id: 'copa-r19',
    tournament_id: 't-copa1',
    full_name: 'Rayan Zaiter',
    phone: '',
    position: 'Attaquant',
    message: null,
    created_at: '2026-12-06T21:40:38Z',
    paid: false,
  },
  {
    id: 'copa-r20',
    tournament_id: 't-copa1',
    full_name: 'Ali Fahda',
    phone: '',
    position: 'Attaquant',
    message: null,
    created_at: '2026-12-06T21:42:43Z',
    paid: false,
  },
  {
    id: 'copa-r21',
    tournament_id: 't-copa1',
    full_name: 'Rami Hamdan',
    phone: '',
    position: 'Défenseur',
    message: null,
    created_at: '2026-12-06T21:43:33Z',
    paid: false,
  },
  {
    id: 'copa-r22',
    tournament_id: 't-copa1',
    full_name: 'Mahdi Charif',
    phone: '',
    position: null,
    message: null,
    created_at: '2026-12-06T22:28:51Z',
    paid: false,
  },
  {
    id: 'copa-r23',
    tournament_id: 't-copa1',
    full_name: 'Hady Halaoui',
    phone: '',
    position: 'Gardien',
    message: null,
    created_at: '2026-12-07T10:04:08Z',
    paid: false,
  },
  {
    id: 'copa-r24',
    tournament_id: 't-copa1',
    full_name: 'Mohamed Hamade',
    phone: '',
    position: 'Milieu',
    message: null,
    created_at: '2026-12-07T10:30:02Z',
    paid: false,
  },
  {
    id: 'copa-r25',
    tournament_id: 't-copa1',
    full_name: 'Zein Monheim',
    phone: '',
    position: 'Défenseur',
    message: null,
    created_at: '2026-12-07T14:48:57Z',
    paid: false,
  },
  {
    id: 'copa-r26',
    tournament_id: 't-copa1',
    full_name: 'Ahmad Bou Hamdan',
    phone: '',
    position: null,
    message: null,
    created_at: '2026-12-08T00:12:53Z',
    paid: false,
  },
];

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
      edition: '2e édition',
      date: '2027-02-07T16:00:00+01:00',
      location: 'À définir',
      referees: null,
      description: '2e édition, format draft : les deux entraîneurs ont composé leur équipe.',
      status: 'a_venir',
      registrations_open: false,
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
      price: '20 €',
    },
    {
      id: 't-euro27',
      name: 'Euro 2027 — Sélection FIFAC',
      edition: 'Équipe de la communauté',
      date: null,
      location: null,
      referees: null,
      description:
        "Le président et la FIFAC sélectionnent l'équipe A et l'équipe B (6 joueurs chacune) qui représenteront la communauté à l'Euro 2027 et au tournoi intercentre. Pas d'inscription : la sélection se fait sur les tournois et les fives.",
      status: 'a_venir',
      registrations_open: false,
      price: null,
      selection: true,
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

  // Les vraies unes du Journal FIFAC (pages dans assets/journal)
  // 8 vs 8 : les deux équipes du draft (liste des inscriptions FIFAC).
  // Place 0 : gardien, 1-3 : défense, 4-6 : milieu, 7 : attaque, -1 : banc.
  const DRAFT: [string, string, string, [string, number][]][] = [
    [
      'tac-rami',
      'Équipe Coach Rami',
      '#E5484D',
      [
        ['Zein Monheim', 0],
        ['Dany Assaf', 1],
        ['Jawad Kataya', 2],
        ['Mohamed Farhat', 3],
        ['Ali Mohamadou', 4],
        ['Yacine Fer', 5],
        ['Haidar Charif', 6],
        ['Maxime Boutari', 7],
        ['Ali Sbeity', -1],
        ['Hady Darwish', -1],
        ['Rami Hamdan', -1],
      ],
    ],
    [
      'tac-imad',
      'Équipe Coach Imad',
      '#3E63DD',
      [
        ['Brayan Mortada', 0],
        ['Jad Fahda', 1],
        ['Atef', 2],
        ['Ali Fahda', 3],
        ['Mido Brahim', 4],
        ['Mehdi Neffati', 5],
        ['Ahmad Sbeity', 6],
        ['Hady Halaoui', 7],
        ['Nadir Lajoie', -1],
        ['Rida Nassar', -1],
        ['Mohamed Baiz', -1],
      ],
    ],
  ];
  const POS_OF = (place: number): Player['position'] =>
    place === 0
      ? 'Gardien'
      : place <= 3 && place > 0
        ? 'Défenseur'
        : place >= 4 && place <= 6
          ? 'Milieu'
          : place === 7
            ? 'Attaquant'
            : null;
  DRAFT.forEach(([id, name, color, roster]) => {
    teams.push({ id, tournament_id: 't-tactique', name, group_name: null, color });
    roster.forEach(([p, place], i) => players.push({ id: `${id}-p${i}`, team_id: id, name: p, number: null, position: POS_OF(place) }));
  });

  const articles: Article[] = [
    {
      id: 'une-8v8',
      title: 'Le calme avant la tempête',
      subtitle: 'Spécial 8v8 : le compte à rebours est lancé. Coach Rami et Coach Imad se livrent.',
      body: 'Spécial 8v8 : le compte à rebours est lancé. Coach Rami et Coach Imad se livrent.',
      category: 'une',
      published_at: '2026-12-07T09:00:00+01:00',
    },
    {
      id: 'une-merci',
      title: 'Merci à vous tous',
      subtitle: 'La chaîne Twitch de la FIFAC débloque la monétisation. Et la Copa Karim est née : les inscriptions sont ouvertes.',
      body: 'La chaîne Twitch de la FIFAC débloque la monétisation. Et la Copa Karim est née : les inscriptions sont ouvertes.',
      category: 'une',
      published_at: '2026-12-06T21:00:00+01:00',
    },
    {
      id: 'une-bilan',
      title: 'La DDT championne du monde',
      subtitle: 'Le bilan de la 6e Coupe du Monde FIFAC : la finale aux tirs au but, les récompenses et les chiffres.',
      body: 'Le bilan de la 6e Coupe du Monde FIFAC : la finale aux tirs au but, les récompenses et les chiffres.',
      category: 'une',
      published_at: '2026-12-06T12:00:00+01:00',
    },
    {
      id: 'une-reverence',
      title: 'Le président tire sa révérence',
      subtitle: 'Communiqué officiel : la lettre du président à la famille FIFAC.',
      body: 'Communiqué officiel : la lettre du président à la famille FIFAC.',
      category: 'une',
      published_at: '2026-12-06T10:00:00+01:00',
    },
    {
      id: 'une-jourj',
      title: 'Jour J',
      subtitle: 'Ce soir, une équipe sera sacrée championne du monde. Le tirage des poules et les capitaines.',
      body: 'Ce soir, une équipe sera sacrée championne du monde. Le tirage des poules et les capitaines.',
      category: 'une',
      published_at: '2026-12-05T09:00:00+01:00',
    },
    {
      id: 'une-otage',
      title: 'Pris en otage, le président cède',
      subtitle: 'Édition exceptionnelle : menacé et ligoté chez lui, le président de la FIFAC a fini par plier.',
      body: 'Édition exceptionnelle : menacé et ligoté chez lui, le président de la FIFAC a fini par plier.',
      category: 'une',
      published_at: '2026-12-02T09:00:00+01:00',
    },
    {
      id: 'une-equipes',
      title: 'Les 6 équipes sont connues',
      subtitle: 'Révélées en live : trente-six joueurs, six couleurs, une seule coupe. Et le mot du président.',
      body: 'Révélées en live : trente-six joueurs, six couleurs, une seule coupe. Et le mot du président.',
      category: 'une',
      published_at: '2026-12-01T22:00:00+01:00',
    },
    {
      id: 'une-defenseurs',
      title: 'Ils ne passeront pas',
      subtitle: 'Édition spéciale défenseurs : Jawad Kataya, Haidar Charif et Jad Fahda prennent la parole.',
      body: 'Édition spéciale défenseurs : Jawad Kataya, Haidar Charif et Jad Fahda prennent la parole.',
      category: 'une',
      published_at: '2026-11-30T09:00:00+01:00',
    },
    {
      id: 'une-cdm',
      title: 'Six équipes, une seule coupe',
      subtitle: "La Coupe du Monde FIFAC s'annonce comme la plus folle. Les arbitres Bilal Reda et Alexandre Wehbi se présentent.",
      body: "La Coupe du Monde FIFAC s'annonce comme la plus folle. Les arbitres Bilal Reda et Alexandre Wehbi se présentent.",
      category: 'une',
      published_at: '2026-11-27T12:00:00+01:00',
    },
    {
      id: 'une-arbitre',
      title: 'C’est lui la loi',
      subtitle: 'Interview : Bilal Reda, premier arbitre officiellement dévoilé de la Coupe du Monde.',
      body: 'Interview : Bilal Reda, premier arbitre officiellement dévoilé de la Coupe du Monde.',
      category: 'une',
      published_at: '2026-11-27T09:00:00+01:00',
    },
    {
      id: 'une-euro',
      title: 'Objectif Euro 2027',
      subtitle: "Le président de la FIFAC s'est confié en conférence de presse. Et les annonces sont lourdes.",
      body: "Le président de la FIFAC s'est confié en conférence de presse. Et les annonces sont lourdes.",
      category: 'une',
      published_at: '2026-11-25T21:00:00+01:00',
    },
    {
      id: 'une-halaoui',
      title: 'Halaoui raccroche les gants',
      subtitle: 'Élu meilleur gardien en 2024, il veut désormais jouer… numéro 9.',
      body: 'Élu meilleur gardien en 2024, il veut désormais jouer… numéro 9.',
      category: 'une',
      published_at: '2026-11-22T12:00:00+01:00',
    },
    {
      id: 'une-transfert',
      title: 'Neffati chez Rami, Halaoui chez Imad',
      subtitle: "Coup de tonnerre : le président a tranché, les deux joueurs changent d'équipe.",
      body: "Coup de tonnerre : le président a tranché, les deux joueurs changent d'équipe.",
      category: 'une',
      published_at: '2026-11-22T09:00:00+01:00',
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
    registrations: COPA_REGISTRATIONS,
    motm_votes: [],
    weekly_teams: [],
    profiles: [],
    profile_identities: [],
    profile_phones: [],
    profile_legacy: [],
    article_likes: [],
    article_comments: [],
    comment_reports: [],
    tournament_referees: [],
    five_referees: [],
    notification_prefs: [],
    admins: [],
    fives: [],
    five_signups: [],
    member_activity: [],
    supporters: [],
    notifications: [],
    treve: [{ id: '1', active: false, starts_on: null, ends_on: null, message: null, updated_at: '2026-12-31T00:00:00Z' }],
    comment_reactions: [],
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
    player_cards: [],
    card_types: DEFAULT_CARD_TYPES,
    special_cards: [],
    bets: [],
    bet_entries: [],
    app_errors: [],
    president: [],
    callups: [],
    callup_reasons: [],
    archived_players: [],
    pay_settings: [],
    payment_claims: [],
    season_teams: [],
    card_reveals: [],
    card_awards: [],
    card_seasons: [{ id: 1, label: '2026-2027', started_at: '2026-12-15T00:00:00Z', ended_at: null }],
    manager_tx: [],
    manager_listings: [],
    manager_card_bids: [],
    manager_card_drops: [],
    manager_journees: [],
    data_versions: [],
    five_leagues: [],
    five_league_matches: [],
    five_league_goals: [],
    callup_players: [],
  };
}

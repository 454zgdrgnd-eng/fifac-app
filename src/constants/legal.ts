/** Textes des règles de la communauté et de la politique de confidentialité (affichés dans l'appli et publiés en ligne). */

export interface LegalSection {
  title: string;
  paragraphs: string[];
}

export const LEGAL_UPDATED = '30 décembre 2026';

export const RULES: LegalSection[] = [
  {
    title: 'Tolérance zéro',
    paragraphs: [
      "La FIFAC est une communauté de foot entre amis. Aucun contenu ni comportement abusif n'est toléré : insultes, harcèlement, menaces, propos racistes, sexistes, homophobes ou discriminatoires, contenus violents, sexuels ou choquants, moqueries visant une personne.",
      "Un contenu qui enfreint ces règles est retiré, et son auteur peut être exclu de l'appli, définitivement si besoin.",
    ],
  },
  {
    title: 'Photos et vidéos',
    paragraphs: [
      "Publie seulement des photos et vidéos où les personnes visibles sont d'accord pour apparaître. Pas de photo prise à l'insu de quelqu'un, pas de contenu dont tu n'as pas les droits.",
      'Les vidéos « Temps forts » sont réservées à la FIFAC : il est interdit de les enregistrer ou de les diffuser ailleurs.',
    ],
  },
  {
    title: 'Signaler et masquer',
    paragraphs: [
      "Chaque publication et chaque commentaire peut être signalé avec le menu « … ». Tu peux aussi masquer toutes les publications d'un membre.",
      'Les signalements sont examinés par la FIFAC sous 24 heures : le contenu est retiré et son auteur averti ou exclu si besoin.',
    ],
  },
  {
    title: 'Pronos',
    paragraphs: [
      "Les pronos FIFAC sont un jeu entre membres, sans argent : on gagne seulement des points pour le classement. Rien ne s'achète et rien ne se gagne en argent ou en cadeau.",
    ],
  },
  {
    title: 'Ton compte',
    paragraphs: [
      'Un compte par personne. Les inscriptions aux tournois se font avec ton propre compte. Tu peux supprimer ton compte et tes données à tout moment dans « Mon profil ».',
    ],
  },
];

export const PRIVACY: LegalSection[] = [
  {
    title: 'Qui sommes-nous ?',
    paragraphs: [
      "L'appli FIFAC est éditée par l'association FIFAC (loi 1901), 101 avenue de la République, 93150 Le Blanc-Mesnil, représentée par son président. Elle est réservée aux membres qui ont reçu un code d'invitation.",
    ],
  },
  {
    title: 'Les données que nous gardons',
    paragraphs: [
      'Ton adresse e-mail, pour te connecter avec un code (sans mot de passe).',
      "Ton pseudo, ton poste, ta photo de profil, ton prénom et nom, et ton numéro de téléphone (obligatoire, pour l'organisation des inscriptions et des paiements). Ton prénom et nom servent à te relier à ton palmarès et peuvent apparaître sur ta carte de joueur et dans les classements de la communauté.",
      "Ce que tu publies : photos, vidéos, commentaires, « j'aime », votes et pronos.",
      "Tes inscriptions aux tournois et aux fives : nom, téléphone (pour que l'organisation te joigne), message éventuel et statut du paiement. Aux fives officiels, ton équipe du jour, tes matchs, tes buts et, si tu es gardien, tes clean sheets (FIFAC League). Le paiement lui-même se fait en dehors de l'appli (Revolut, Wero ou virement) : nous ne voyons jamais tes coordonnées bancaires.",
      "Tes réponses aux convocations de la sélection (présent ou non), et le motif éventuel d'un refus.",
      "Si tu les acceptes, un identifiant de notifications pour t'envoyer les alertes de l'appli.",
      "En cas de bug, un rapport technique (message d'erreur, écran, type de téléphone, version de l'appli), relié à ton compte, pour corriger le problème. Il ne contient ni tes photos ni tes messages.",
      "Les notifications que l'appli t'envoie, gardées 30 jours pour que tu puisses les retrouver dans l'écran Activité, puis effacées.",
      "La date de ta dernière ouverture de l'appli, pour que le président sache qui est actif. Seule la plus récente est gardée, et elle est effacée avec ton compte.",
      "Si tu l'autorises, l'appli ajoute à ton calendrier les tournois et fives auxquels tu t'inscris. Elle ne lit pas ton calendrier.",
    ],
  },
  {
    title: 'Pourquoi',
    paragraphs: [
      "Uniquement pour faire fonctionner la communauté : organiser les tournois et les fives, afficher les résultats, cartes et classements, faire vivre le fil et les jeux, et te prévenir des nouveautés. Aucune publicité, aucune revente, aucun pistage d'une appli à l'autre.",
    ],
  },
  {
    title: 'Qui peut les voir',
    paragraphs: [
      "Les membres de la FIFAC voient ton pseudo, ta photo, ta carte, tes publications et tes résultats. Ton e-mail, ton téléphone, le statut de tes paiements et le motif d'un refus de convocation ne sont visibles que par toi et par le président de la FIFAC. Les autres membres voient seulement si tu as confirmé ou décliné une convocation. Les rapports de bugs et la date de ta dernière ouverture de l'appli ne sont vus que par le président.",
      "Tes pronos restent cachés jusqu'au début du match ou à la fermeture du prono.",
    ],
  },
  {
    title: 'Où et combien de temps',
    paragraphs: [
      "Les données sont hébergées chez notre prestataire Supabase, sur des serveurs situés dans l'Union européenne, avec des règles d'accès vérifiées par le serveur. Ta session de connexion est gardée dans le trousseau chiffré de ton téléphone.",
      "Elles sont gardées tant que ton compte existe. Les résultats sportifs (scores, buteurs, palmarès) font partie de l'histoire des tournois et peuvent être conservés sous ton nom de joueur.",
    ],
  },
  {
    title: 'Tes droits',
    paragraphs: [
      "Tu peux consulter et modifier tes informations dans « Mon profil », et supprimer ton compte à tout moment depuis l'appli : tes données personnelles sont alors effacées.",
      'Pour toute demande (accès, rectification, effacement, opposition), écris à la FIFAC : Lafifac1@gmail.com. Tu peux aussi saisir la CNIL (cnil.fr).',
    ],
  },
  {
    title: 'Mineurs',
    paragraphs: ["L'appli est destinée aux personnes de 16 ans et plus."],
  },
];

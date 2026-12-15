# Appli FIFAC

Appli officielle de la FIFAC, pour iPhone et Android. Elle est construite avec Expo (React Native).

## Ce qu'il y a dedans

| Onglet | Contenu |
|---|---|
| **Accueil** | Prochain tournoi avec compte à rebours, **prochain five (places, Je viens)**, **équipe de la semaine**, matchs en direct, inscriptions ouvertes, dernière une, derniers résultats, bouton Twitch |
| **Tournois** | Liste des tournois, puis pour chacun : matchs, classement des poules, équipes, récompenses et buteurs (le Soulier d'or se calcule tout seul) |
| **Match** | Score en direct (mis à jour toutes les 15 s), buteurs, homme du match **désigné par l'arbitre** ; pour les **finales**, MVP **voté par les organisateurs** (vote secret, 1 voix par admin) |
| **Classements** | **Ballon d'Or** : course de la saison (% de chances à l'instant T), **années passées** (podiums, Soulier d'or et meilleur gardien de chaque saison) et **classement général** de tous les temps. **Soulier d'or** de la saison (buts, matchs, moyenne), **Main d'or** des gardiens. **Les points ne sont jamais affichés** : seulement les rangs et les % |
| **Équipe de la semaine** | Après chaque five : le 5 type sur un terrain (GB, 2 DEF, 2 ATT) **+ un remplaçant** sur le banc, l'homme du five, l'historique et les habitués. **Joueur et gardien du mois** (élus par les organisateurs, avec photo et petit mot). Photos des joueurs : photo de profil, ou photo ajoutée par l'admin |
| **Actu** | Trois rubriques : **📸 Photos** (le fil façon Instagram : les joueurs publient leurs photos de fives et d'événements, double-tap pour liker, commentaires, signalement, masquer quelqu'un), **Le Journal** (communiqués, unes, satire) et **Foot Sans Filtre** (vidéos et clips des lives). Likes et commentaires partout (joueurs connectés) |
| **Five** | Date, lieu, prix, places (au choix de l'admin), bouton « Je viens », **liste d'attente automatique** (si quelqu'un se désiste, le premier en attente prend sa place) |
| **Espace arbitre** | Visible dans le profil des arbitres désignés : les feuilles de match de **leur** compétition uniquement (statut, score, buts, homme du match) |
| **Profil** | Connexion par email + code. Carte joueur (pseudo, poste, note /99), matchs, buts, hommes du match, palmarès, **progression vers le Hall of Fame** (« il te manque… »). Le vrai nom n'est visible que par le joueur et la FIFAC. Bouton « Supprimer mon compte » (obligatoire pour Apple) |
| **Hall of Fame** | Critères (5 compétitions remportées + 5 récompenses individuelles + 12 sélections dans l'équipe de la semaine), membres, et les joueurs les plus proches |
| **Jeux** | On choisit son jeu : **FIFAC Manager** et **Pronos FIFAC** (d'autres jeux viendront) |
| **FIFAC Manager** | Ligues de 5 à 10 managers (code d'invitation), **mercato aux enchères secrètes** (500 pièces, 5 à 8 joueurs de la commu), compo de 5 (GB, 2 DEF, 2 ATT) à chaque five, **duels** calculés sur les notes des organisateurs (20 pts de notes = 0 but, puis 1 but tous les 4 pts), classement, recrues libres à 1 pièce |
| **Pronos FIFAC** | Pronostic du score de chaque match FIFAC jusqu'au coup d'envoi ; score exact +3, bon résultat +1 ; classement |
| **Plus** | **Mon profil** (en haut), **Notifications**, équipe de la semaine, Hall of Fame, inscriptions, Twitch, **Espace président** (visible seulement pour les admins) |

**Espace président** (réservé aux comptes admin) :

- créer des tournois, ouvrir ou fermer les inscriptions, changer le statut ;
- ajouter les équipes (poule, couleur) et les joueurs (numéro, poste) ;
- programmer les matchs ;
- **feuille de match en direct** : passer le match « En direct », ajouter un but (le score se met à jour), désigner l'homme du match choisi par l'arbitre ; pour une finale (étape nommée « Finale »), chaque organisateur vote pour le MVP, puis « Valider le MVP » ;
- **publier l'équipe de la semaine** de chaque five (avec aperçu), la modifier ou la supprimer ;
- attribuer les récompenses ;
- publier une une ;
- consulter les inscriptions, appeler les inscrits et cocher **Payé / À payer** ;
- **lier les joueurs à leur compte** : quand tu tapes un nom (équipe d'un tournoi ou équipe de la semaine), l'appli propose les comptes correspondants. En choisir un relie ses stats à son profil ;
- **Arbitres** : dans chaque tournoi (Réglages), choisis les arbitres de la compétition. Retire-les à la compétition suivante pour leur enlever l'accès ;
- **Admins** : dans Joueurs, donne ou retire les droits admin ;
- **Notes du five** : dans Espace président → Fives, « Noter les joueurs » sous chaque five joué (sur 10, par demi-point ; « absent » = 0). Ces notes font les scores de FIFAC Manager ;
- **Fives** : crée un five (date, lieu, nombre de places, prix), ouvre ou ferme les inscriptions ; sur la page du five, coche **Payé / À payer** pour chaque joueur (visible seulement par les admins) ;
- **Publier** : une une, un communiqué, ou une **vidéo Foot Sans Filtre** (envoyée depuis le téléphone, 50 Mo max, ou lien d'un clip Twitch/YouTube) ;
- **Annoncer le live 🔴** : envoie une notification à tout le monde ;
- **Signalements** : les commentaires signalés par les joueurs, à supprimer ou à garder ;
- **Joueurs** : liste des comptes avec les vrais noms, et saisie du **palmarès d'avant l'appli** (titres et récompenses déjà gagnés), pour que le Hall of Fame tienne compte de l'histoire de la FIFAC.

Les critères du Hall of Fame (`HALL_OF_FAME`), la saison (`SEASON`) et le barème du Ballon d'Or (`BALLON_DOR_POINTS`) se changent dans `src/config.ts`. Le vote du Ballon d'Or viendra plus tard.

**Paiements** : bouton « Payer » sur les inscriptions aux tournois (si un prix est renseigné dans Réglages) et aux fives. Il ouvre le lien Revolut de la FIFAC (`PAYMENT_URL` dans `src/config.ts`) : carte, Apple Pay ou Revolut, sans commission d'Apple (service réel, hors appli). L'admin coche ensuite « Payé ». Attention, les paiements par carte via un lien Revolut perso sont plafonnés (souvent 250 £/semaine). Une fois la FIFAC en association, on pourra brancher un paiement automatique (Stripe).

**Notifications** : elles partent toutes seules quand un match passe « En direct », quand l'équipe de la semaine est publiée, quand des inscriptions s'ouvrent et quand un five est créé. Le bouton « Annoncer le live » sert pour Twitch. Elles marchent sur l'appli installée (pas dans Expo Go ni sur le web) : il faut lancer `npx eas-cli@latest init` une fois pour relier le projet à Expo.

**Vidéos** : elles sont stockées dans Supabase (offre gratuite : 1 Go au total et 50 Mo par vidéo, soit une trentaine de clips). Au-delà, passe à l'offre Pro de Supabase ou mets plutôt les liens des clips Twitch.

**Commentaires et règles d'Apple** : dès que les utilisateurs peuvent publier, Apple exige un filtre, un signalement, le blocage des utilisateurs abusifs et une modération. Tout est en place : liste de mots interdits (`BANNED_WORDS` dans `src/config.ts`), bouton « … » sur chaque commentaire (Signaler / Masquer les commentaires de ce joueur / Supprimer), et la page Signalements pour les admins. Dans App Store Connect, indique aussi une adresse de contact.

> Tant que Supabase n'est pas branché, l'appli tourne **hors ligne** avec les vraies données FIFAC : le palmarès du site (CDM 1 à 6, LDC 1, 8 contre 8, vainqueurs, joueurs, récompenses, finale de la CDM 6, Ballon d'Or 2025), les événements à venir (8 vs 8 du 24 janvier, Copa Karim et ses 6 équipes, Euro 2027) et les premières unes. Pour tester toutes les fonctionnalités avec des données fictives complètes, mets `EXPO_PUBLIC_DATASET=demo` dans `.env`.
> En mode démo, le code de connexion est `000000`. Avec `demo@fifac.fr`, tu ouvres un profil déjà rempli. En démo, tout compte connecté a accès à l'espace président.

---

## 1. Tester sur ton iPhone (10 min)

Il te faut un ordinateur (Mac ou Windows) avec [Node.js](https://nodejs.org) (version LTS).

```bash
cd fifac-app
npm install
npx expo start
```

Installe **Expo Go** sur ton iPhone, puis scanne le QR code qui s'affiche dans le terminal. L'appli s'ouvre en mode démo.

## 1 bis. Installer la vraie appli sur ton iPhone, gratuitement (Mac + Xcode)

Avec un identifiant Apple gratuit (sans abonnement) : l'appli marche 7 jours, puis il faut la réinstaller ; pas de notifications.

1. Installe **Xcode** (App Store du Mac), ouvre-le une fois, accepte la licence et installe la plateforme iOS proposée.
2. Xcode → Réglages → Comptes → **+** → Identifiant Apple.
3. Branche l'iPhone, « Faire confiance à cet ordinateur ». Sur l'iPhone : Réglages → Confidentialité et sécurité → **Mode développeur** → activé (redémarrage).
4. Double-clique sur **`installer-sur-mon-iphone.command`** dans le dossier `fifac-app` (ou lance-le depuis le Terminal).
5. Sur l'iPhone, au premier lancement : Réglages → Général → **VPN et gestion de l'appareil** → ton identifiant → **Faire confiance**.

## 2. Brancher la vraie base de données (gratuit)

1. Crée un compte sur [supabase.com](https://supabase.com), puis un projet (région : Europe/Paris).
2. Va dans **SQL Editor**, crée une nouvelle requête, colle tout le contenu de `supabase/schema.sql` et clique sur **Run**. Fais pareil avec `supabase/seed.sql` pour partir avec les vraies données FIFAC (palmarès complet, événements, unes).
3. Pour que l'email contienne un **code à 6 chiffres**, va dans **Authentication > Email Templates > Magic Link** et mets `{{ .Token }}` dans le message (ex. « Ton code FIFAC : {{ .Token }} »).
   Avant le lancement, branche un vrai service d'envoi d'emails (**Authentication > SMTP**, par exemple Brevo ou Resend) : celui de Supabase n'envoie que quelques emails par heure.
4. Crée ton compte depuis l'appli (onglet Profil). Fais pareil pour Farhat, Nadir et Ahmad. Puis, dans **SQL Editor**, donne-leur les droits président :
   ```sql
   insert into public.admins (id)
   select id from auth.users where email in ('ton@email.fr');
   ```
5. Va dans **Project Settings > API** et copie l'URL et la clé `anon public`.
6. Copie `.env.example` en `.env` et remplis-le :
   ```
   EXPO_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=eyJ...
   EXPO_PUBLIC_TWITCH_URL=https://www.twitch.tv/lafifac
   EXPO_PUBLIC_PRIVACY_URL=https://...
   EXPO_PUBLIC_DONATION_URL=https://...   # page de dons (facultatif)
   ```
7. Relance `npx expo start`. Le bandeau démo disparaît et l'appli est vide, prête pour la prochaine Coupe du Monde.

La clé `anon` peut être publique. La sécurité est assurée par les règles de la base : le public peut seulement lire, voter (quand le vote est ouvert) et s'inscrire (quand les inscriptions sont ouvertes). Tout le reste est réservé aux admins.

## 3. Publier sur l'App Store

Pas besoin de Mac : la compilation se fait dans le cloud d'Expo (EAS).

1. Crée un compte gratuit sur [expo.dev](https://expo.dev).
2. Mets les 4 valeurs du `.env` dans `eas.json`, sous `build > production > env`. Le fichier `.env` n'est pas envoyé au cloud.
   ```json
   "production": { "autoIncrement": true, "env": { "EXPO_PUBLIC_SUPABASE_URL": "...", "EXPO_PUBLIC_SUPABASE_ANON_KEY": "...", "EXPO_PUBLIC_TWITCH_URL": "...", "EXPO_PUBLIC_PRIVACY_URL": "..." } }
   ```
3. Vérifie l'identifiant de l'appli dans `app.json` (`ios.bundleIdentifier`, actuellement `fr.fifac.app`). Il doit être unique sur l'App Store.
4. Lance la compilation :
   ```bash
   npx eas-cli@latest login
   npx eas-cli@latest build --platform ios --profile production
   ```
   EAS te demande de te connecter avec ton compte Apple Developer et crée les certificats tout seul.
5. Envoie la compilation à Apple :
   ```bash
   npx eas-cli@latest submit --platform ios --latest
   ```
6. Dans [App Store Connect](https://appstoreconnect.apple.com) :
   - teste d'abord avec **TestFlight** (toi et l'équipe) ;
   - remplis la fiche : description, captures d'écran iPhone, catégorie Sports ;
   - **URL de politique de confidentialité** (obligatoire) ;
   - **Confidentialité de l'app** : déclare « Nom », « Adresse e-mail » et « Numéro de téléphone » (compte et inscriptions), non utilisés pour du suivi ;
   - **Compte pour la validation** : Apple doit pouvoir se connecter. Comme la connexion se fait par code email, indique dans les notes que le profil est facultatif (tout le reste marche sans compte). Si Apple demande quand même un compte de test, il faudra ajouter une connexion par mot de passe pour ce compte précis ;
   - envoie l'appli en validation.

Pour Android, c'est la même chose avec `--platform android` (compte Google Play, 25 $ une fois).

## Barème des classements (privé)

Le classement de la saison reprend la feuille « Classement FIFAC » : participation 1, victoire 3, nul (tirs au but compris) 1, clean sheet d'équipe 1, but 1, homme du match 2, défenseur du match 1, gardien du match 1, clean sheet du gardien +2, 1er de poule 3, demi-finale 3, finale 6, titre 10, Soulier d'or / meilleur gardien / meilleur défenseur 4, MVP de la finale 5, sélection dans l'équipe de la semaine 3 (+4 pour l'homme du five). Réglable dans `src/config.ts` (et dans la fonction SQL `season_bonus` pour la partie privée).

- **Défenseur du match** et **gardien du match** : l'arbitre ou l'admin les choisit en bas de la feuille de match (cadenas « Privé »). Ils comptent dans les classements, mais **aucun joueur ne voit combien de fois quelqu'un l'a été**. Côté base, la table `match_private` et les stats importées `player_stats` ne sont lisibles que par les admins ; l'appli ne reçoit qu'un total par joueur.
- **Homme du match** : reste visible (fiche match et profil).
- **Classement général** : barème du site FIFAC (Coupe du Monde 100, Ligue des Champions 90, autre tournoi 15, Ballon d'Or 100/90/80, Soulier d'or ou meilleur gardien de la saison 60, récompense de tournoi 40, MVP 25, coach 15).

## Accès réservé à la communauté

- **Sans compte** (ou sans code), l'appli n'affiche qu'une page : les résultats du **dernier événement** (champion, finale, MVP, Soulier d'or, meilleurs buteurs) et le bouton de connexion.
- Pour **créer un compte**, il faut le **code d'invitation** (au départ `FIFAC2027`). Tu le vois et le changes dans **Espace président → Code d'invitation**. Changer le code ne déconnecte personne : il sert seulement aux nouveaux comptes.
- Une fois connecté, on **reste connecté** (pas de reconnexion tous les X mois), jusqu'à « Se déconnecter » ou la suppression du compte.
- Côté base : le contenu de la commu (journal, photos, profils, fives, équipe de la semaine…) n'est lisible que par les membres ; seuls les résultats des tournois sont publics.
- **Pseudos** : uniques, sans tenir compte des majuscules, accents, espaces et ponctuation (« AliGoal » = « ali goal »).
- **Validation Apple** : dans les notes pour Apple, donne le code d'invitation et un compte de test.
- **Option** : à la sortie, demande la distribution « non répertoriée » (l'appli ne se trouve qu'avec ton lien) : developer.apple.com/support/unlisted-app-distribution.

## Photos (fil Actu)

- Bucket Supabase `photos` (créé par `schema.sql`) : 10 Mo max par photo, chaque joueur ne peut envoyer que dans son propre dossier.
- Signalements dans **Espace président → Signalements** (photos et commentaires) : supprimer ou garder.
- Apple exige pour ce type de contenu : filtre de mots, signalement, masquage d'un utilisateur et modération. Tout y est.

## À personnaliser

- **Logo** : icône de l'appli = version « icône » noir et doré (le C + le ballon) ; dans l'appli = logo FIFAC complet. Redessinés en haute définition (`assets/images/icon.png`, `logo.png`, `splash-icon.png`). Si tu as les originaux en HD (le PDF), remplace-les (icône : 1024×1024, sans transparence).
- **Couleurs** : `src/constants/theme.ts` (noir, doré, crème).
- **Données démo** : `src/lib/demo-data.ts`.

## Structure

```
src/app/           écrans (1 fichier = 1 écran)
  (tabs)/          Accueil, Tournois, Jeux, Journal, Plus
  jeux/            FIFAC Manager, Pronos
  admin/           Espace président
src/components/    éléments d'interface
src/lib/           données (Supabase ou démo), calculs (classements, buteurs, votes, carrières, Hall of Fame)
supabase/          schéma de la base
```

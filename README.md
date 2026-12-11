# Appli FIFAC

Appli officielle de la FIFAC, pour iPhone et Android. Elle est construite avec Expo (React Native).

## Ce qu'il y a dedans

| Onglet | Contenu |
|---|---|
| **Accueil** | Prochain tournoi avec compte à rebours, **équipe de la semaine**, matchs en direct, inscriptions ouvertes, dernière une, derniers résultats, bouton Twitch |
| **Tournois** | Liste des tournois, puis pour chacun : matchs, classement des poules, équipes, récompenses et buteurs (le Soulier d'or se calcule tout seul) |
| **Match** | Score en direct (mis à jour toutes les 15 s), buteurs, homme du match **désigné par l'arbitre** ; pour les **finales**, vote du public (1 vote par téléphone) |
| **Équipe de la semaine** | Après chaque five : le 5 type sur un terrain (GB, 2 DEF, 2 ATT), l'homme du five, l'historique des semaines et les habitués |
| **Journal** | Les unes FIFAC (communiqués, unes, satire) avec **likes et commentaires** (réservés aux joueurs connectés) |
| **Profil** | Connexion par email + code. Carte joueur (pseudo, poste, note /99), matchs, buts, hommes du match, palmarès, **progression vers le Hall of Fame** (« il te manque… »). Le vrai nom n'est visible que par le joueur et la FIFAC. Bouton « Supprimer mon compte » (obligatoire pour Apple) |
| **Hall of Fame** | Critères (5 compétitions remportées + 5 récompenses individuelles + 12 sélections dans l'équipe de la semaine), membres, et les joueurs les plus proches |
| **Plus** | Équipe de la semaine, Hall of Fame, inscriptions, Twitch, **Espace président** (visible seulement pour les admins) |

**Espace président** (réservé aux comptes admin) :

- créer des tournois, ouvrir ou fermer les inscriptions, changer le statut ;
- ajouter les équipes (poule, couleur) et les joueurs (numéro, poste) ;
- programmer les matchs ;
- **feuille de match en direct** : passer le match « En direct », ajouter un but (le score se met à jour), désigner l'homme du match choisi par l'arbitre ; pour une finale (étape nommée « Finale »), ouvrir ou fermer le vote du public ;
- **publier l'équipe de la semaine** de chaque five (avec aperçu), la modifier ou la supprimer ;
- attribuer les récompenses ;
- publier une une ;
- consulter les inscriptions et appeler les inscrits ;
- **lier les joueurs à leur compte** : quand tu tapes un nom (équipe d'un tournoi ou équipe de la semaine), l'appli propose les comptes correspondants. En choisir un relie ses stats à son profil ;
- **Signalements** : les commentaires signalés par les joueurs, à supprimer ou à garder ;
- **Joueurs** : liste des comptes avec les vrais noms, et saisie du **palmarès d'avant l'appli** (titres et récompenses déjà gagnés), pour que le Hall of Fame tienne compte de l'histoire de la FIFAC.

Les critères du Hall of Fame se changent dans `src/config.ts` (`HALL_OF_FAME`).

**Commentaires et règles d'Apple** : dès que les utilisateurs peuvent publier, Apple exige un filtre, un signalement, le blocage des utilisateurs abusifs et une modération. Tout est en place : liste de mots interdits (`BANNED_WORDS` dans `src/config.ts`), bouton « … » sur chaque commentaire (Signaler / Masquer les commentaires de ce joueur / Supprimer), et la page Signalements pour les admins. Dans App Store Connect, indique aussi une adresse de contact.

> Tant que Supabase n'est pas branché, l'appli tourne en **mode démo** (données fictives, bandeau « Mode démo »).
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

## 2. Brancher la vraie base de données (gratuit)

1. Crée un compte sur [supabase.com](https://supabase.com), puis un projet (région : Europe/Paris).
2. Va dans **SQL Editor**, crée une nouvelle requête, colle tout le contenu de `supabase/schema.sql` et clique sur **Run**.
3. Pour que l'email contienne un **code à 6 chiffres**, va dans **Authentication > Email Templates > Magic Link** et mets `{{ .Token }}` dans le message (ex. « Ton code FIFAC : {{ .Token }} »).
   Avant le lancement, branche un vrai service d'envoi d'emails (**Authentication > SMTP**, par exemple Brevo ou Resend) : celui de Supabase n'envoie que quelques emails par heure.
4. Crée ton compte depuis l'appli (onglet Profil). Fais pareil pour Farhat, Nadir et Ahmad. Puis, dans **SQL Editor**, donne-leur les droits président :
   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email in ('ton@email.fr');
   ```
5. Va dans **Project Settings > API** et copie l'URL et la clé `anon public`.
6. Copie `.env.example` en `.env` et remplis-le :
   ```
   EXPO_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=eyJ...
   EXPO_PUBLIC_TWITCH_URL=https://www.twitch.tv/lafifac
   EXPO_PUBLIC_PRIVACY_URL=https://...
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

## À personnaliser

- **Logo** : icône de l'appli = version « icône » noir et doré (le C + le ballon) ; dans l'appli = logo FIFAC complet. Redessinés en haute définition (`assets/images/icon.png`, `logo.png`, `splash-icon.png`). Si tu as les originaux en HD (le PDF), remplace-les (icône : 1024×1024, sans transparence).
- **Couleurs** : `src/constants/theme.ts` (noir, doré, crème).
- **Données démo** : `src/lib/demo-data.ts`.

## Structure

```
src/app/           écrans (1 fichier = 1 écran)
  (tabs)/          Accueil, Tournois, Journal, Profil, Plus
  admin/           Espace président
src/components/    éléments d'interface
src/lib/           données (Supabase ou démo), calculs (classements, buteurs, votes, carrières, Hall of Fame)
supabase/          schéma de la base
```

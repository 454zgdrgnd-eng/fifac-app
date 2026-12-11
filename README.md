# Appli FIFAC

Appli officielle de la FIFAC, pour iPhone et Android. Elle est construite avec Expo (React Native).

## Ce qu'il y a dedans

| Onglet | Contenu |
|---|---|
| **Accueil** | Prochain tournoi avec compte à rebours, **équipe de la semaine**, matchs en direct, inscriptions ouvertes, dernière une, derniers résultats, bouton Twitch |
| **Tournois** | Liste des tournois, puis pour chacun : matchs, classement des poules, équipes et récompenses |
| **Match** | Score en direct (mis à jour toutes les 15 s), buteurs, homme du match **désigné par l'arbitre** ; pour les **finales**, vote du public (1 vote par téléphone) |
| **Équipe de la semaine** | Après chaque five : le 5 type sur un terrain (GB, 2 DEF, 2 ATT), l'homme du five, l'historique des semaines et les habitués |
| **Stats** | Soulier d'or (calculé tout seul à partir des buts), MVP de la finale, meilleur gardien, meilleur défenseur, classement des buteurs |
| **Journal** | Les unes FIFAC : communiqués, unes, satire |
| **Plus** | Équipe de la semaine, inscriptions (nom, téléphone, poste), Twitch, **Espace président** |

**Espace président** (réservé aux comptes admin) :

- créer des tournois, ouvrir ou fermer les inscriptions, changer le statut ;
- ajouter les équipes (poule, couleur) et les joueurs (numéro, poste) ;
- programmer les matchs ;
- **feuille de match en direct** : passer le match « En direct », ajouter un but (le score se met à jour), désigner l'homme du match choisi par l'arbitre ; pour une finale (étape nommée « Finale »), ouvrir ou fermer le vote du public ;
- **publier l'équipe de la semaine** de chaque five (avec aperçu), la modifier ou la supprimer ;
- attribuer les récompenses ;
- publier une une ;
- consulter les inscriptions et appeler les inscrits.

> Tant que Supabase n'est pas branché, l'appli tourne en **mode démo** (données fictives, bandeau « Mode démo »).
> En mode démo, le mot de passe de l'espace président est `fifac`.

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
3. Va dans **Authentication > Users > Add user** et crée ton compte (email et mot de passe). Fais pareil pour Farhat, Nadir et Ahmad si tu veux qu'ils aient l'accès.
4. Dans **SQL Editor**, donne-leur les droits président :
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
   - **Confidentialité de l'app** : déclare « Nom » et « Numéro de téléphone », collectés pour les inscriptions et non utilisés pour du suivi ;
   - envoie l'appli en validation.

Pour Android, c'est la même chose avec `--platform android` (compte Google Play, 25 $ une fois).

## À personnaliser

- **Logo** : l'icône et le logo (`assets/images/icon.png`, `logo.png`, `splash-icon.png`) sont redessinés en haute définition d'après le logo FIFAC. Si tu as le fichier original en HD, remplace-les (icône : 1024×1024, sans transparence).
- **Couleurs** : `src/constants/theme.ts` (bordeaux, crème et or, comme le logo).
- **Données démo** : `src/lib/demo-data.ts`.

## Structure

```
src/app/           écrans (1 fichier = 1 écran)
  (tabs)/          Accueil, Tournois, Stats, Journal, Plus
  admin/           Espace président
src/components/    éléments d'interface
src/lib/           données (Supabase ou démo), calculs (classements, buteurs, votes)
supabase/          schéma de la base
```

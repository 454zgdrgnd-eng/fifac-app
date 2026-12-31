# Contribuer à l'appli FIFAC

Merci de donner un coup de main ! Quelques règles simples pour que tout le monde travaille sur le même code sans rien casser.

## Lancer l'appli sur ton ordi

1. Installe [Node.js](https://nodejs.org) (version 20 ou plus).
2. Récupère le code : `git clone https://github.com/454zgdrgnd-eng/fifac-app.git` puis `cd fifac-app`.
3. Installe les dépendances : `npm install`.
4. Lance : `npx expo start`, puis appuie sur `w` pour l'ouvrir dans le navigateur, ou scanne le QR code avec l'appli Expo Go.

Sans fichier `.env`, l'appli tourne en **mode démo** : données fictives, rien n'est envoyé au vrai serveur.
Pour avoir des données de test complètes : `EXPO_PUBLIC_DATASET=demo npx expo start`.

## Proposer une modification

1. Pars toujours du code le plus récent : `git checkout main && git pull`.
2. Crée une branche à ton nom : `git checkout -b prenom/ce-que-je-change`.
3. Fais tes modifs, puis vérifie qu'il n'y a pas d'erreur :
   - `npx tsc --noEmit` (types)
   - `npx expo lint` (règles du code)
4. Envoie ta branche : `git push -u origin prenom/ce-que-je-change`.
5. Sur GitHub, ouvre une **Pull Request**. Rayan la relit avant de l'intégrer.

Ne pousse jamais directement sur `main`.

## À savoir

- L'appli est en **français**, avec un ton simple et direct.
- Code : Expo (React Native), expo-router, TypeScript strict. Les écrans sont dans `src/app`, les composants dans `src/components`, la logique dans `src/lib`.
- Base de données : Supabase. Les changements de base se font avec un fichier dans `supabase/` (patch SQL). Seul Rayan les lance.
- Les mises en ligne (App Store) sont faites par Rayan uniquement.
- N'ajoute **jamais** de mot de passe, de clé secrète ou de fichier `.env` dans le code.

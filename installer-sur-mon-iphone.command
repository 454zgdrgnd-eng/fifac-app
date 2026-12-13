#!/bin/bash
# Installe l'appli FIFAC sur ton iPhone branché, avec ton compte Apple gratuit.
cd "$(dirname "$0")"
echo "1/3 · Installation des dépendances…"
npm install || exit 1
echo "2/3 · Préparation du projet iPhone…"
FREE_SIGNING=1 npx expo prebuild --platform ios --clean || exit 1
echo "3/3 · Compilation et installation sur ton iPhone (5 à 15 min la première fois)…"
FREE_SIGNING=1 npx expo run:ios --device --configuration Release

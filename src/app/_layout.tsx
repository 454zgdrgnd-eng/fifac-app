import * as ScreenOrientation from 'expo-screen-orientation';
import { DarkTheme, router, Stack, ThemeProvider, usePathname, type ErrorBoundaryProps } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Platform, View } from 'react-native';
import { UpdateGate } from '@/components/update-gate';
import { StatusBar } from 'expo-status-bar';

import { BusyOverlay } from '@/components/busy-overlay';
import { MenuSheetHost } from '@/components/menu-sheet';
import { NotificationRouter } from '@/components/notification-router';
import { Button, Loading, T } from '@/components/ui';
import { C } from '@/constants/theme';
import { useMember } from '@/lib/session';
import { getMe } from '@/lib/api';
import { backend } from '@/lib/backend';
import { trimOldCutouts } from '@/lib/player-photo';
import { installErrorReporting, reportError, setCurrentScreen } from '@/lib/error-report';
import { claimPresidencyIfEmpty } from '@/lib/president';
import '@/lib/activity';

// Les bugs chez les membres remontent au président (Espace président > Rapports d'erreurs)
installErrorReporting();

/** Écran affiché si une page plante : le bug est signalé et on peut réessayer. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => {
    reportError(error, true);
  }, [error]);
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 16 }}>
      <T variant="h2" style={{ textAlign: 'center' }}>
        Oups, un bug 😬
      </T>
      <T style={{ color: C.muted, textAlign: 'center' }}>Le problème a été signalé à la FIFAC pour être corrigé.</T>
      <Button title="Réessayer" icon="refresh" onPress={retry} />
    </View>
  );
}

const theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: C.bg,
    card: C.bg,
    primary: C.gold,
    text: C.text,
    border: C.border,
  },
};

export default function RootLayout() {
  const { loading, member } = useMember();
  // Écran actuel, noté dans les rapports de bugs
  const pathname = usePathname();
  useEffect(() => {
    setCurrentScreen(pathname);
  }, [pathname]);
  // Connexion / création de profil → accueil ; déconnexion → page visiteur
  const was = useRef<boolean | null>(null);
  // Appli en portrait ; seul l'écran géant passe en paysage
  useEffect(() => {
    if (Platform.OS !== 'web') ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
  }, []);
  // Règles de la communauté pas encore acceptées (comptes créés avant) : on les présente une fois
  useEffect(() => {
    if (!member) return;
    getMe()
      .then((m) => {
        if (m.profile && !m.profile.rules_accepted_at) router.push('/regles');
        // Téléphone obligatoire (comptes créés avant) : demandé une fois
        else if (m.profile && !m.phone) router.push('/telephone');
      })
      .catch(() => {});
  }, [member]);
  // Président : les anciennes photos détourées sont recadrées sur le joueur (une fois)
  useEffect(() => {
    if (!member || Platform.OS === 'web') return;
    backend
      .isAdmin()
      .then((admin) => (admin ? trimOldCutouts() : undefined))
      .catch(() => {});
  }, [member]);
  // Président : le premier organisateur connecté est affiché comme président (pseudo en or), une seule fois
  useEffect(() => {
    if (!member) return;
    backend
      .isAdmin()
      .then((admin) => (admin ? claimPresidencyIfEmpty() : undefined))
      .catch(() => {});
  }, [member]);
  useEffect(() => {
    if (loading) return;
    if (was.current !== null && was.current !== member) router.replace(member ? '/' : '/bienvenue');
    was.current = member;
  }, [loading, member]);
  if (loading) return <Loading />;
  return (
    <ThemeProvider value={theme}>
      <StatusBar style="light" />
      <NotificationRouter />
      <MenuSheetHost />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: C.bg },
          headerTintColor: C.gold,
          headerTitleStyle: { color: C.text, fontWeight: '700' },
          headerShadowVisible: false,
          headerBackButtonDisplayMode: 'minimal',
          contentStyle: { backgroundColor: C.bg },
        }}>
        {/* Membres (code d'invitation validé) : toute l'appli */}
        <Stack.Protected guard={member} redirectTo="/bienvenue">
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="tournoi/[id]" options={{ title: 'Tournoi' }} />
          <Stack.Screen name="convocations/[id]" options={{ title: 'Convocations' }} />
          <Stack.Screen name="match/[id]" options={{ title: 'Match' }} />
          <Stack.Screen name="article/[id]" options={{ title: '' }} />
          <Stack.Screen name="photo/[id]" options={{ title: 'Photo' }} />
          <Stack.Screen name="photo/nouvelle" options={{ title: 'Nouvelle publication', presentation: 'modal' }} />
          <Stack.Screen name="equipe-semaine" options={{ title: 'Équipe de la semaine' }} />
          <Stack.Screen name="joueurs-du-mois" options={{ title: 'Joueurs du mois' }} />
          <Stack.Screen name="admin/equipe-semaine" options={{ title: 'Semaine et mois' }} />
          <Stack.Screen name="hall-of-fame" options={{ title: 'Hall of Fame' }} />
          <Stack.Screen name="comparer" options={{ title: 'Comparer' }} />
          <Stack.Screen name="modifier-profil" options={{ title: 'Modifier mon profil' }} />
          <Stack.Screen name="notifications" options={{ title: 'Notifications' }} />
          <Stack.Screen name="admin/notifier" options={{ title: 'Écrire une notification' }} />
          <Stack.Screen name="joueur/[id]" options={{ title: 'Joueur' }} />
          <Stack.Screen name="admin/joueurs" options={{ title: 'Joueurs inscrits' }} />
          <Stack.Screen name="admin/cartes" options={{ title: 'Joueurs' }} />
          <Stack.Screen name="admin/journal" options={{ title: 'Journal' }} />
          <Stack.Screen name="admin/tournois" options={{ title: 'Compétitions' }} />
          <Stack.Screen name="admin/invitation" options={{ title: "Code d'invitation" }} />
          <Stack.Screen name="admin/treve" options={{ title: 'Trêve' }} />
          <Stack.Screen name="admin/paiement" options={{ title: 'Moyens de paiement' }} />
          <Stack.Screen name="admin/saison" options={{ title: 'Récompenses de la saison' }} />
          <Stack.Screen name="admin/cartes-a-reveler" options={{ title: 'Cartes à révéler' }} />
          <Stack.Screen name="toty" options={{ title: 'Team of the Year' }} />
          <Stack.Screen name="admin/test-arbitre" options={{ title: 'Tester le mode arbitre' }} />
          <Stack.Screen name="admin/carte/[key]" options={{ title: 'Carte du joueur' }} />
          <Stack.Screen name="admin/recadrer/[key]" options={{ title: 'Recadrer la photo' }} />
          <Stack.Screen name="collection" options={{ title: 'Collection FIFAC' }} />
          <Stack.Screen name="admin/historique" options={{ title: 'Historique' }} />
          <Stack.Screen name="admin/course-trophees" options={{ title: 'Course aux trophées' }} />
          <Stack.Screen name="photo/likes/[id]" options={{ title: "J'aime" }} />
          <Stack.Screen name="article/likes/[id]" options={{ title: "J'aime" }} />
          <Stack.Screen name="activite" options={{ title: 'Activité' }} />
          <Stack.Screen name="admin/cartes-speciales/index" options={{ title: 'Cartes FIFAC' }} />
          <Stack.Screen name="admin/cartes-speciales/[type]" options={{ title: 'Donner une carte' }} />
          <Stack.Screen name="admin/moderation" options={{ title: 'Signalements' }} />
          <Stack.Screen name="arbitre" options={{ title: 'Espace arbitre' }} />
          <Stack.Screen name="five/[id]" options={{ title: 'Five' }} />
          <Stack.Screen name="ligue/[id]" options={{ title: 'FIFAC League' }} />
          <Stack.Screen name="admin/ligue/[id]" options={{ title: 'Équipes du soir' }} />
          <Stack.Screen name="admin/fives" options={{ title: 'Fives' }} />
          <Stack.Screen name="admin/notes/[id]" options={{ title: 'Notes du five' }} />
          <Stack.Screen name="jeux/manager/index" options={{ title: 'FIFAC Manager' }} />
          <Stack.Screen name="jeux/manager/[id]" options={{ title: 'Ligue' }} />
          <Stack.Screen name="jeux/pronos" options={{ title: 'Pronos FIFAC' }} />
          <Stack.Screen name="jeux/pari/[id]" options={{ title: 'Prono' }} />
          <Stack.Screen name="jeux/paris/[group]" options={{ title: 'Pronos' }} />
          <Stack.Screen name="admin/paris" options={{ title: 'Pronos spéciaux' }} />
          <Stack.Screen name="admin/membres" options={{ title: 'Activité des membres' }} />
          <Stack.Screen name="admin/relier" options={{ title: 'Comptes à relier' }} />
          <Stack.Screen name="admin/erreurs" options={{ title: "Rapports d'erreurs" }} />
          <Stack.Screen name="admin/convocations" options={{ title: 'Convocations' }} />
          <Stack.Screen name="admin/match-selection/[id]" options={{ title: 'Match' }} />
          <Stack.Screen name="admin/arbitres" options={{ title: 'Arbitres' }} />
          <Stack.Screen name="ecran/[id]" options={{ headerShown: false, animation: 'fade' }} />
          <Stack.Screen name="inscription" options={{ title: 'Inscription', presentation: 'modal' }} />
          <Stack.Screen name="admin/index" options={{ title: 'Espace président' }} />
          <Stack.Screen name="admin/tournoi/[id]" options={{ title: 'Gérer le tournoi' }} />
          <Stack.Screen name="admin/match/[id]" options={{ title: 'Feuille de match' }} />
          <Stack.Screen name="admin/article" options={{ title: 'Publier', presentation: 'modal' }} />
          <Stack.Screen name="admin/video" options={{ title: 'Nouveau temps fort', presentation: 'modal' }} />
          <Stack.Screen name="admin/inscriptions" options={{ title: 'Inscriptions' }} />
        </Stack.Protected>
        <Stack.Screen name="profil" options={{ title: '' }} />
        <Stack.Screen name="confidentialite" options={{ title: 'Confidentialité' }} />
        <Stack.Screen name="regles" options={{ title: 'Règles de la communauté' }} />
        <Stack.Screen name="telephone" options={{ title: 'Ton téléphone' }} />
        {/* Visiteurs : le dernier événement et la connexion, c'est tout (écran de repli, à laisser en dernier) */}
        <Stack.Screen name="bienvenue" options={{ headerShown: false }} />
      </Stack>
      <UpdateGate />
      <BusyOverlay />
    </ThemeProvider>
  );
}

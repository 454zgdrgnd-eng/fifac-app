import Ionicons from '@expo/vector-icons/Ionicons';
import { TabList, TabSlot, TabTrigger, Tabs, type TabTriggerSlotProps } from 'expo-router/ui';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { C } from '@/constants/theme';
import { tap } from '@/lib/haptics';
import type { IconName } from './ui';

/** Barre d'onglets toujours en bas de l'écran (iPhone, Android et web). */
export default function AppTabs() {
  const insets = useSafeAreaInsets();
  return (
    <Tabs>
      <TabSlot style={{ flex: 1 }} />
      <TabList style={StyleSheet.flatten([styles.bar, { paddingBottom: Math.max(insets.bottom, 10) }])}>
        <TabTrigger name="index" href="/" asChild>
          <TabButton icon="home">Accueil</TabButton>
        </TabTrigger>
        <TabTrigger name="tournois" href="/tournois" asChild>
          <TabButton icon="calendar">Saison</TabButton>
        </TabTrigger>
        <TabTrigger name="journal" href="/journal" asChild>
          <TabButton icon="camera">Actu</TabButton>
        </TabTrigger>
        <TabTrigger name="classements" href="/classements" asChild>
          <TabButton icon="podium">Classement</TabButton>
        </TabTrigger>
        <TabTrigger name="jeux" href="/jeux" asChild>
          <TabButton icon="game-controller">Jeux</TabButton>
        </TabTrigger>
        <TabTrigger name="plus" href="/plus" asChild>
          <TabButton icon="ellipsis-horizontal-circle">Plus</TabButton>
        </TabTrigger>
      </TabList>
    </Tabs>
  );
}

type Props = Omit<TabTriggerSlotProps, 'ref'> & Pick<ComponentProps<typeof Pressable>, 'ref'> & { icon: IconName };

function TabButton({ children, isFocused, icon, onPress, ...props }: Props) {
  const color = isFocused ? C.gold : C.muted;
  return (
    <Pressable
      {...props}
      onPress={(e) => {
        if (!isFocused) tap();
        onPress?.(e);
      }}
      style={styles.btn}>
      <View style={[styles.pill, isFocused && { backgroundColor: C.goldSoft }]}>
        <Ionicons name={isFocused ? icon : (`${icon}-outline` as IconName)} size={22} color={color} />
      </View>
      <Text style={[styles.label, { color }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
        {children}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: 'rgba(14,13,12,0.98)',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: C.border,
    paddingTop: 6,
  },
  btn: { flex: 1, alignItems: 'center', gap: 2 },
  pill: { width: 50, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 10, fontWeight: '700' },
});

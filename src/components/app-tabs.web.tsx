import Ionicons from '@expo/vector-icons/Ionicons';
import { TabList, TabSlot, TabTrigger, Tabs, type TabTriggerSlotProps } from 'expo-router/ui';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { C } from '@/constants/theme';
import type { IconName } from './ui';

/** Version web (aperçu navigateur) : barre d'onglets façon iPhone. */
export default function AppTabs() {
  return (
    <Tabs>
      <TabSlot style={{ flex: 1 }} />
      <TabList style={styles.bar}>
        <TabTrigger name="index" href="/" asChild>
          <TabButton icon="home">Accueil</TabButton>
        </TabTrigger>
        <TabTrigger name="tournois" href="/tournois" asChild>
          <TabButton icon="trophy">Tournois</TabButton>
        </TabTrigger>
        <TabTrigger name="journal" href="/journal" asChild>
          <TabButton icon="newspaper">Journal</TabButton>
        </TabTrigger>
        <TabTrigger name="profil" href="/profil" asChild>
          <TabButton icon="person-circle">Profil</TabButton>
        </TabTrigger>
        <TabTrigger name="plus" href="/plus" asChild>
          <TabButton icon="ellipsis-horizontal-circle">Plus</TabButton>
        </TabTrigger>
      </TabList>
    </Tabs>
  );
}

type Props = Omit<TabTriggerSlotProps, 'ref'> & Pick<ComponentProps<typeof Pressable>, 'ref'> & { icon: IconName };

function TabButton({ children, isFocused, icon, ...props }: Props) {
  const color = isFocused ? C.gold : C.muted;
  return (
    <Pressable {...props} style={styles.btn}>
      <Ionicons name={isFocused ? icon : (`${icon}-outline` as IconName)} size={22} color={color} />
      <Text style={[styles.label, { color }]}>{children}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: 'rgba(14,13,12,0.96)',
    borderTopWidth: 1,
    borderTopColor: C.border,
    paddingTop: 8,
    paddingBottom: 22,
  },
  btn: { flex: 1, alignItems: 'center', gap: 3 },
  label: { fontSize: 10, fontWeight: '600' },
});

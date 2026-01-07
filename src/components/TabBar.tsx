import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { KioskTab } from '../types';

type Props = {
  activeTab: KioskTab;
  locked: boolean;
  onSelectTab: (tab: KioskTab) => void;
};

export function TabBar({ activeTab, locked, onSelectTab }: Props) {
  if (locked) return null;
  return (
    <View style={styles.container}>
      <TabButton
        label="Kiosk"
        active={activeTab === 'kiosk'}
        onPress={() => onSelectTab('kiosk')}
      />
      <TabButton
        label="Settings"
        active={activeTab === 'settings'}
        onPress={() => onSelectTab('settings')}
      />
      <TabButton
        label="Logs"
        active={activeTab === 'logs'}
        onPress={() => onSelectTab('logs')}
      />
    </View>
  );
}

function TabButton({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={[styles.tab, active ? styles.tabActive : null]}>
      <Text style={[styles.tabText, active ? styles.tabTextActive : null]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    padding: 8,
    backgroundColor: '#0B1220',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)',
    gap: 8,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  tabActive: {
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  tabText: {
    color: 'rgba(255,255,255,0.78)',
    fontWeight: '700',
    fontSize: 13,
  },
  tabTextActive: {
    color: '#fff',
  },
});



import React from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import type { SessionLogEntry } from '../types';

type Props = {
  logs: SessionLogEntry[];
  onClear: () => void;
  onRefresh: () => void;
};

export function LogsScreen({ logs, onClear, onRefresh }: Props) {
  const recent = logs.slice(-100).reverse();

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Session Logs</Text>
        <View style={styles.actions}>
          <Pressable onPress={onRefresh} style={styles.btn}>
            <Text style={styles.btnText}>Refresh</Text>
          </Pressable>
          <Pressable onPress={onClear} style={[styles.btn, styles.btnDanger]}>
            <Text style={styles.btnText}>Clear</Text>
          </Pressable>
        </View>
      </View>

      <FlatList
        data={recent}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => <LogRow entry={item} />}
        ListEmptyComponent={<Text style={styles.muted}>No logs yet.</Text>}
      />
    </View>
  );
}

function LogRow({ entry }: { entry: SessionLogEntry }) {
  const color = actionColor(entry.action);
  const ts = new Date(entry.timestamp).toLocaleString();
  return (
    <View style={[styles.row, { borderLeftColor: color }]}>
      <View style={styles.rowTop}>
        <Text style={styles.action}>{entry.action}</Text>
        <Text style={styles.time}>{ts}</Text>
      </View>
      {entry.url ? (
        <Text style={styles.url} numberOfLines={2}>
          {entry.url}
        </Text>
      ) : null}
      {entry.detail ? (
        <Text style={styles.detail} numberOfLines={2}>
          {entry.detail}
        </Text>
      ) : null}
    </View>
  );
}

function actionColor(action: SessionLogEntry['action']): string {
  switch (action) {
    case 'Navigate':
      return '#38BDF8';
    case 'Blocked':
      return '#F97316';
    case 'Error':
      return '#FB7185';
    case 'ConfigSync':
      return '#60A5FA';
    case 'Refresh':
      return '#A78BFA';
    case 'Home':
      return '#34D399';
    case 'Lock':
      return '#F87171';
    case 'Unlock':
      return '#22C55E';
    case 'ResetToHome':
      return '#FBBF24';
    default:
      return '#9CA3AF';
  }
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0B1220' },
  header: {
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  title: { color: '#fff', fontSize: 18, fontWeight: '900' },
  actions: { flexDirection: 'row', gap: 10 },
  btn: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
  },
  btnDanger: { backgroundColor: 'rgba(239,68,68,0.26)' },
  btnText: { color: '#fff', fontWeight: '900', fontSize: 12 },
  listContent: { padding: 14, gap: 10, paddingBottom: 24 },
  muted: { color: 'rgba(255,255,255,0.7)', fontWeight: '600', padding: 14 },
  row: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    borderLeftWidth: 5,
  },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  action: { color: '#fff', fontWeight: '900' },
  time: { color: 'rgba(255,255,255,0.65)', fontWeight: '700', fontSize: 12 },
  url: { color: 'rgba(255,255,255,0.9)', fontWeight: '700', marginTop: 6 },
  detail: { color: 'rgba(255,255,255,0.78)', fontWeight: '600', marginTop: 4 },
});



import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { Bookmark } from '../types';

type Props = {
  visible: boolean;
  bookmarks: Bookmark[];
  onSelect: (bookmark: Bookmark) => void;
};

export function BookmarkBar({ visible, bookmarks, onSelect }: Props) {
  if (!visible) return null;
  if (!bookmarks || bookmarks.length === 0) return null;

  return (
    <View style={styles.container}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.content}>
        {bookmarks.map((b) => (
          <Pressable key={b.id} onPress={() => onSelect(b)} style={styles.pill}>
            <Text style={styles.pillText} numberOfLines={1}>
              {b.title}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#0B1220',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
    paddingVertical: 8,
  },
  content: {
    paddingHorizontal: 8,
    gap: 8,
    alignItems: 'center',
  },
  pill: {
    maxWidth: 220,
    backgroundColor: 'rgba(255,255,255,0.10)',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  pillText: {
    color: '#fff',
    fontWeight: '900',
    fontSize: 13,
  },
});



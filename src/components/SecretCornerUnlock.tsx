import React, { useCallback, useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

type Props = {
  enabled: boolean;
  tapsRequired?: number;
  timeoutMs?: number;
  onTriggered: () => void;
};

export function SecretCornerUnlock({
  enabled,
  tapsRequired = 5,
  timeoutMs = 1500,
  onTriggered,
}: Props) {
  const tapCountRef = useRef(0);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const reset = useCallback(() => {
    tapCountRef.current = 0;
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!enabled) reset();
  }, [enabled, reset]);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  const onPress = useCallback(() => {
    if (!enabled) return;

    tapCountRef.current = tapCountRef.current + 1;

    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => reset(), timeoutMs);

    if (tapCountRef.current >= tapsRequired) {
      reset();
      // Defer so we never synchronously update parents during any internal state processing.
      setTimeout(() => onTriggered(), 0);
    }
  }, [enabled, onTriggered, reset, tapsRequired, timeoutMs]);

  if (!enabled) return null;

  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      <Pressable
        onPress={onPress}
        hitSlop={12}
        style={styles.hotspot}
        accessibilityLabel="Secret admin unlock hotspot"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  hotspot: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 56,
    height: 56,
    opacity: 0.01,
    backgroundColor: '#000',
  },
});



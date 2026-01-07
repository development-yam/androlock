import React from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

type Props = {
  visible: boolean;
  urlValue: string;
  onChangeUrlValue: (value: string) => void;
  onSubmitUrl: () => void;
  canGoBack: boolean;
  canGoForward: boolean;
  navigationEnabled: boolean;
  refreshEnabled: boolean;
  onBack: () => void;
  onForward: () => void;
  onHome: () => void;
  onRefresh: () => void;
  lockLabel: string;
  onPressLock: () => void;
};

export function Toolbar({
  visible,
  urlValue,
  onChangeUrlValue,
  onSubmitUrl,
  canGoBack,
  canGoForward,
  navigationEnabled,
  refreshEnabled,
  onBack,
  onForward,
  onHome,
  onRefresh,
  lockLabel,
  onPressLock,
}: Props) {
  if (!visible) return null;

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <IconButton label="◀" onPress={onBack} disabled={!navigationEnabled || !canGoBack} />
        <IconButton label="▶" onPress={onForward} disabled={!navigationEnabled || !canGoForward} />
        <IconButton label="⌂" onPress={onHome} />

        <View style={styles.urlWrap}>
          <TextInput
            value={urlValue}
            onChangeText={onChangeUrlValue}
            placeholder="Enter URL"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            returnKeyType="go"
            onSubmitEditing={onSubmitUrl}
            style={styles.urlInput}
            placeholderTextColor="rgba(255,255,255,0.45)"
          />
        </View>

        <IconButton label="⟳" onPress={onRefresh} disabled={!refreshEnabled} />
        <Pressable onPress={onPressLock} style={styles.lockBtn}>
          <Text style={styles.lockText}>{lockLabel}</Text>
        </Pressable>
      </View>
    </View>
  );
}

function IconButton({
  label,
  onPress,
  disabled,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[styles.iconBtn, disabled ? styles.iconBtnDisabled : null]}
    >
      <Text style={[styles.iconText, disabled ? styles.iconTextDisabled : null]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#0B1220',
    padding: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  row: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.10)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnDisabled: {
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  iconText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '800',
  },
  iconTextDisabled: {
    color: 'rgba(255,255,255,0.35)',
  },
  urlWrap: {
    flex: 1,
    height: 38,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.10)',
    paddingHorizontal: 10,
    justifyContent: 'center',
  },
  urlInput: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
    paddingVertical: 0,
  },
  lockBtn: {
    paddingHorizontal: 12,
    height: 38,
    borderRadius: 10,
    backgroundColor: 'rgba(239,68,68,0.24)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '900',
  },
});



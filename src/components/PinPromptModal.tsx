import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

type Props = {
  visible: boolean;
  title: string;
  pinLabel?: string;
  confirmLabel?: string;
  onCancel: () => void;
  onConfirm: (pin: string) => Promise<boolean> | boolean;
  errorText?: string;
};

export function PinPromptModal({
  visible,
  title,
  pinLabel = 'Admin PIN',
  confirmLabel = 'Confirm',
  onCancel,
  onConfirm,
  errorText = 'Incorrect PIN',
}: Props) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setPin('');
    setError(null);
    setBusy(false);
  }, [visible]);

  const canConfirm = useMemo(() => pin.trim().length > 0 && !busy, [pin, busy]);

  async function handleConfirm() {
    if (!canConfirm) return;
    setBusy(true);
    setError(null);
    try {
      const ok = await onConfirm(pin.trim());
      if (!ok) {
        setError(errorText);
        setBusy(false);
      }
    } catch {
      setError(errorText);
      setBusy(false);
    }
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.label}>{pinLabel}</Text>
          <TextInput
            value={pin}
            onChangeText={(t) => {
              setPin(t);
              if (error) setError(null);
            }}
            secureTextEntry
            placeholder="Enter PIN"
            keyboardType="number-pad"
            style={styles.input}
            editable={!busy}
            onSubmitEditing={handleConfirm}
            returnKeyType="done"
          />
          {error ? <Text style={styles.error}>{error}</Text> : null}

          <View style={styles.row}>
            <Pressable onPress={onCancel} style={[styles.btn, styles.btnSecondary]} disabled={busy}>
              <Text style={styles.btnSecondaryText}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={handleConfirm}
              style={[styles.btn, canConfirm ? styles.btnPrimary : styles.btnDisabled]}
              disabled={!canConfirm}
            >
              <Text style={styles.btnPrimaryText}>{confirmLabel}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 16,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 12,
    color: '#111827',
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: '#111827',
  },
  error: {
    marginTop: 8,
    color: '#B91C1C',
    fontSize: 13,
    fontWeight: '600',
  },
  row: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  btn: {
    flex: 1,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  btnPrimary: {
    backgroundColor: '#111827',
  },
  btnDisabled: {
    backgroundColor: '#9CA3AF',
  },
  btnPrimaryText: {
    color: '#fff',
    fontWeight: '700',
  },
  btnSecondary: {
    backgroundColor: '#F3F4F6',
  },
  btnSecondaryText: {
    color: '#111827',
    fontWeight: '700',
  },
});



import { NativeModules, Platform } from 'react-native';

type KioskModeNative = {
  setLocked: (locked: boolean) => void;
};

const Native: KioskModeNative | undefined = (NativeModules as any)?.KioskMode;

export function setNativeLocked(locked: boolean) {
  if (Platform.OS !== 'android') return;
  try {
    Native?.setLocked?.(locked);
  } catch {
    // no-op (native module may be missing in dev)
  }
}



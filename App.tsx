import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, StatusBar, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import {
  appendLog,
  clearLogs,
  ensureDefaultData,
  getConfig,
  getLogs,
  subscribeConfig,
  subscribeLogs,
  subscribeSettings,
  updateConfig,
  updateSettings,
} from './src/db/bolt';
import { PinPromptModal } from './src/components/PinPromptModal';
import { BookmarkBar } from './src/components/BookmarkBar';
import { SecretCornerUnlock } from './src/components/SecretCornerUnlock';
import { TabBar } from './src/components/TabBar';
import { Toolbar } from './src/components/Toolbar';
import { setNativeLocked } from './src/native/KioskNative';
import { KioskScreen } from './src/screens/KioskScreen';
import { LogsScreen } from './src/screens/LogsScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import type { KioskConfig, KioskSettings, KioskTab, SessionLogEntry } from './src/types';
import { sanitizeConfigJson } from './src/utils/configJson';
import { fetchJsonWithTimeout } from './src/utils/fetchJson';
import { normalizeUrl } from './src/utils/url';

export default function App() {
  const [loaded, setLoaded] = useState(false);
  const [config, setConfigState] = useState<KioskConfig | null>(null);
  const [settings, setSettingsState] = useState<KioskSettings | null>(null);
  const [logs, setLogsState] = useState<SessionLogEntry[]>([]);

  const [activeTab, setActiveTab] = useState<KioskTab>('kiosk');

  const [kioskUri, setKioskUri] = useState<string>('https://google.com');
  const [nav, setNav] = useState({ url: 'https://google.com', canGoBack: false, canGoForward: false });
  const [urlValue, setUrlValue] = useState('https://google.com');
  const [isEditingUrl, setIsEditingUrl] = useState(false);

  const [pinModal, setPinModal] = useState<{ visible: boolean; mode: 'lock' | 'unlock' }>({
    visible: false,
    mode: 'lock',
  });

  const webCmdRef = useRef<{
    goBack?: () => void;
    goForward?: () => void;
    reload?: () => void;
    navigate?: (url: string) => void;
  } | null>(null);

  const lastLoggedNavUrl = useRef<string>('');
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastRemoteSyncKey = useRef<string>('');

  const locked = settings?.locked ?? false;

  useEffect(() => {
    let unsubConfig: (() => void) | null = null;
    let unsubSettings: (() => void) | null = null;
    let unsubLogs: (() => void) | null = null;

    (async () => {
      const bootstrap = await ensureDefaultData();
      setConfigState(bootstrap.config);
      setSettingsState(bootstrap.settings);
      setKioskUri(bootstrap.config.homeUrl);
      setNav((prev) => ({ ...prev, url: bootstrap.config.homeUrl }));
      setUrlValue(bootstrap.config.homeUrl);
      setLogsState(await getLogs());

      unsubConfig = subscribeConfig((c) => setConfigState(c));
      unsubSettings = subscribeSettings((s) => setSettingsState(s));
      unsubLogs = subscribeLogs((l) => setLogsState(l));

      setLoaded(true);
    })();

    return () => {
      unsubConfig?.();
      unsubSettings?.();
      unsubLogs?.();
    };
  }, []);

  useEffect(() => {
    if (!loaded) return;
    if (locked) setActiveTab('kiosk');
  }, [locked, loaded]);

  useEffect(() => {
    setNativeLocked(locked);
    // Android status bar is handled via native; still hide RN status bar for iOS + consistency.
  }, [locked]);

  useEffect(() => {
    if (!loaded || !config || !settings) return;
    const url = (config.remoteConfigUrl ?? '').trim();
    const enabled = config.remoteConfigEnabled && !!url;
    const key = `${settings.activeConfigId}|${enabled ? '1' : '0'}|${url}`;
    if (!enabled) return;
    if (lastRemoteSyncKey.current === key) return;
    lastRemoteSyncKey.current = key;

    (async () => {
      try {
        const json = await fetchJsonWithTimeout<unknown>(url, 8000);
        const patch = sanitizeConfigJson({ input: json, current: config });
        await updateConfig(settings.activeConfigId, patch);
        await appendLog({ action: 'ConfigSync', url, detail: 'Remote config applied on startup' });
      } catch (e: any) {
        await appendLog({
          action: 'Error',
          url,
          detail: `Remote config fetch failed: ${e?.message ? String(e.message) : 'Unknown error'}`,
        });
      }
    })();
  }, [config, loaded, settings]);

  const toolbarVisible = useMemo(() => {
    if (!config) return false;
    if (locked) return false;
    return config.toolbarEnabled;
  }, [config, locked]);

  const navigationEnabled = config?.navigationButtonsEnabled ?? true;
  const refreshEnabled = config?.refreshEnabled ?? true;
  const bookmarkBarVisible = config?.bookmarkBarEnabled ?? false;

  const resetIdleTimer = useCallback(() => {
    if (!config) return;
    if (!config.idleTimeoutSeconds || config.idleTimeoutSeconds <= 0) return;
    if (idleTimer.current) clearTimeout(idleTimer.current);
    idleTimer.current = setTimeout(async () => {
      if (!config) return;
      const home = normalizeUrl(config.homeUrl);
      setKioskUri(home);
      await appendLog({ action: 'ResetToHome', url: home });
    }, config.idleTimeoutSeconds * 1000);
  }, [config]);

  useEffect(() => {
    return () => {
      if (idleTimer.current) clearTimeout(idleTimer.current);
    };
  }, []);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (locked) return true;
      if (activeTab !== 'kiosk') {
        setActiveTab('kiosk');
        return true;
      }
      if (nav.canGoBack) {
        webCmdRef.current?.goBack?.();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [activeTab, locked, nav.canGoBack]);

  const handleSubmitUrl = useCallback(async () => {
    if (!config) return;
    setIsEditingUrl(false);
    await navigateToUrl(urlValue, 'Manual URL entry');
  }, [config, navigateToUrl, urlValue]);

  const navigateToUrl = useCallback(
    async (url: string, detail?: string) => {
      const next = normalizeUrl(url);
      if (!next) return;
      lastLoggedNavUrl.current = next;
      // Navigate immediately via native WebView ref (faster than waiting for state → render).
      webCmdRef.current?.navigate?.(next);
      setKioskUri(next);
      await appendLog({ action: 'Navigate', url: next, detail });
      resetIdleTimer();
    },
    [resetIdleTimer],
  );

  const handleHome = useCallback(async () => {
    if (!config) return;
    const home = normalizeUrl(config.homeUrl);
    lastLoggedNavUrl.current = home;
    setKioskUri(home);
    await appendLog({ action: 'Home', url: home });
    resetIdleTimer();
  }, [config, resetIdleTimer]);

  const handleRefresh = useCallback(async () => {
    webCmdRef.current?.reload?.();
    await appendLog({ action: 'Refresh', url: nav.url });
    resetIdleTimer();
  }, [nav.url, resetIdleTimer]);

  const promptLockToggle = useCallback(() => {
    if (!settings) return;
    setPinModal({ visible: true, mode: settings.locked ? 'unlock' : 'lock' });
  }, [settings]);

  const handleConfirmPin = useCallback(
    async (pin: string) => {
      if (!settings) return false;
      const ok = pin === settings.adminPin;
      if (!ok) return false;

      const nextLocked = pinModal.mode === 'lock';
      await updateSettings({ locked: nextLocked });
      await appendLog({ action: nextLocked ? 'Lock' : 'Unlock', url: nav.url });
      setPinModal((p) => ({ ...p, visible: false }));
      resetIdleTimer();
      return true;
    },
    [nav.url, pinModal.mode, resetIdleTimer, settings],
  );

  const handleBlocked = useCallback(
    async ({ url, reason }: { url: string; reason: string }) => {
      await appendLog({ action: 'Blocked', url, detail: reason });
      resetIdleTimer();
    },
    [resetIdleTimer],
  );

  const handleNavigate = useCallback(
    async (url: string) => {
      if (!url) return;
      if (url === lastLoggedNavUrl.current) return;
      lastLoggedNavUrl.current = url;
      await appendLog({ action: 'Navigate', url });
      resetIdleTimer();
    },
    [resetIdleTimer],
  );

  const handleNavState = useCallback(
    ({ url, canGoBack, canGoForward }: { url: string; canGoBack: boolean; canGoForward: boolean }) => {
      setNav({ url, canGoBack, canGoForward });
      if (!isEditingUrl) setUrlValue(url);
    },
    [isEditingUrl],
  );

  const handleUpdateConfig = useCallback(
    async (patch: Partial<Omit<KioskConfig, 'id' | 'createdAt'>>) => {
      if (!settings) return;
      const next = await updateConfig(settings.activeConfigId, patch);
      setConfigState(next);
    },
    [settings],
  );

  const handleUpdateSettings = useCallback(async (patch: Partial<Omit<KioskSettings, 'updatedAt'>>) => {
    await updateSettings(patch);
  }, []);

  const handleLogsRefresh = useCallback(async () => {
    setLogsState(await getLogs());
  }, []);

  const handleLogsClear = useCallback(async () => {
    await clearLogs();
  }, []);

  useEffect(() => {
    if (!settings) return;
    let cancelled = false;
    (async () => {
      const cfg = await getConfig(settings.activeConfigId);
      if (cfg && !cancelled) setConfigState(cfg);
    })();
    return () => {
      cancelled = true;
    };
  }, [settings]);

  if (!loaded || !config || !settings) {
  return (
    <SafeAreaProvider>
        <StatusBar barStyle="light-content" />
        <SafeAreaView style={styles.loading} edges={['top', 'bottom']} />
    </SafeAreaProvider>
  );
}

  return (
    <SafeAreaProvider>
      <StatusBar hidden={locked} barStyle="light-content" />
      <SafeAreaView style={styles.root} edges={locked ? [] : ['top', 'bottom']}>
        <Toolbar
          visible={toolbarVisible}
          urlValue={urlValue}
          onChangeUrlValue={(v) => {
            setIsEditingUrl(true);
            setUrlValue(v);
          }}
          onSubmitUrl={handleSubmitUrl}
          canGoBack={nav.canGoBack}
          canGoForward={nav.canGoForward}
          navigationEnabled={navigationEnabled}
          refreshEnabled={refreshEnabled}
          onBack={() => {
            webCmdRef.current?.goBack?.();
            resetIdleTimer();
          }}
          onForward={() => {
            webCmdRef.current?.goForward?.();
            resetIdleTimer();
          }}
          onHome={handleHome}
          onRefresh={handleRefresh}
          lockLabel={locked ? 'Unlock' : 'Lock'}
          onPressLock={promptLockToggle}
        />

        <BookmarkBar
          visible={activeTab === 'kiosk' && bookmarkBarVisible}
          bookmarks={config.bookmarks ?? []}
          onSelect={(b) => {
            navigateToUrl(b.url, `Bookmark: ${b.title}`);
          }}
        />

        <View style={styles.body}>
          {activeTab === 'kiosk' ? (
            <KioskScreen
              config={config}
              uri={kioskUri}
              locked={locked}
              onNavState={handleNavState}
              onBlocked={handleBlocked}
              onNavigate={handleNavigate}
              onLoadError={async ({ url, code, domain, description }) => {
                await appendLog({
                  action: 'Error',
                  url,
                  detail: `${description ?? 'Error'}${domain ? ` | domain: ${domain}` : ''}${
                    typeof code === 'number' ? ` | code: ${code}` : ''
                  }`,
                });
                resetIdleTimer();
              }}
              onRequestHome={handleHome}
              onActivity={resetIdleTimer}
              webviewCommandRef={webCmdRef}
            />
          ) : null}

          {activeTab === 'settings' ? (
            <SettingsScreen
              config={config}
              settings={settings}
              onUpdateConfig={handleUpdateConfig}
              onUpdateSettings={handleUpdateSettings}
            />
          ) : null}

          {activeTab === 'logs' ? (
            <LogsScreen logs={logs} onClear={handleLogsClear} onRefresh={handleLogsRefresh} />
          ) : null}
        </View>

        <TabBar
          activeTab={activeTab}
          locked={locked}
          onSelectTab={(tab) => {
            if (locked) return;
            setActiveTab(tab);
          }}
        />

        <PinPromptModal
          visible={pinModal.visible}
          title={pinModal.mode === 'lock' ? 'Enter PIN to Lock' : 'Enter PIN to Unlock'}
          onCancel={() => setPinModal((p) => ({ ...p, visible: false }))}
          onConfirm={handleConfirmPin}
        />

        <SecretCornerUnlock
          enabled={locked}
          tapsRequired={5}
          timeoutMs={1500}
          onTriggered={() => setPinModal({ visible: true, mode: 'unlock' })}
      />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0B1220' },
  body: { flex: 1 },
  loading: { flex: 1, backgroundColor: '#0B1220' },
});

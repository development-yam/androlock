import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useNetInfo } from '@react-native-community/netinfo';
import { WebView } from 'react-native-webview';
import type {
  WebViewNavigation,
  WebViewErrorEvent,
  WebViewNavigationEvent,
  WebViewShouldStartLoadRequest,
} from 'react-native-webview/lib/WebViewTypes';

import type { KioskConfig } from '../types';
import { decideUrlAllowed, extractHostname, normalizeUrl } from '../utils/url';

type Props = {
  config: KioskConfig;
  uri: string;
  locked: boolean;
  onNavState: (args: { url: string; canGoBack: boolean; canGoForward: boolean }) => void;
  onBlocked: (args: { url: string; reason: string }) => void;
  onNavigate: (url: string) => void;
  onLoadError: (args: { url: string; code?: number; domain?: string; description?: string }) => void;
  onRequestHome: () => void;
  onActivity: () => void;
  webviewCommandRef: React.MutableRefObject<{
    goBack?: () => void;
    goForward?: () => void;
    reload?: () => void;
    navigate?: (url: string) => void;
  } | null>;
};

export function KioskScreen({
  config,
  uri,
  locked,
  onNavState,
  onBlocked,
  onNavigate,
  onLoadError,
  onRequestHome,
  onActivity,
  webviewCommandRef,
}: Props) {
  const netInfo = useNetInfo();
  const webRef = useRef<WebView>(null);
  const lastRequestedUri = useRef<string>('');
  const [blockedBanner, setBlockedBanner] = useState<{
    url: string;
    reason: string;
  } | null>(null);
  const [errorBanner, setErrorBanner] = useState<{
    url: string;
    domain?: string;
    code?: number;
    description?: string;
  } | null>(null);

  const offline = netInfo.isConnected === false || netInfo.isInternetReachable === false;

  const setCommands = useCallback(() => {
    webviewCommandRef.current = {
      goBack: () => webRef.current?.goBack(),
      goForward: () => webRef.current?.goForward(),
      reload: () => webRef.current?.reload(),
      navigate: (nextUrl: string) => {
        const next = normalizeUrl(nextUrl);
        if (!next) return;
        lastRequestedUri.current = next;
        // Navigate immediately; this is faster than waiting on React state propagation.
        webRef.current?.injectJavaScript(`window.location.href = ${JSON.stringify(next)}; true;`);
      },
    };
  }, [webviewCommandRef]);

  useEffect(() => {
    setCommands();
    return () => {
      if (webviewCommandRef.current) webviewCommandRef.current = null;
    };
  }, [setCommands, webviewCommandRef]);

  useEffect(() => {
    const next = normalizeUrl(uri || config.homeUrl);
    if (!next) return;
    if (!webRef.current) return;
    if (!lastRequestedUri.current) {
      lastRequestedUri.current = next;
      return;
    }
    if (lastRequestedUri.current === next) return;
    lastRequestedUri.current = next;
    // Navigate without forcing a remount so back/forward history is preserved.
    webRef.current.injectJavaScript(`window.location.href = ${JSON.stringify(next)}; true;`);
  }, [config.homeUrl, uri]);

  const handleNavigationStateChange = useCallback(
    (navState: WebViewNavigation) => {
      onNavState({
        url: navState.url,
        canGoBack: navState.canGoBack,
        canGoForward: navState.canGoForward,
      });
      onNavigate(navState.url);
      onActivity();
    },
    [onNavState, onNavigate, onActivity],
  );

  const handleShouldStartLoad = useCallback(
    (req: WebViewShouldStartLoadRequest) => {
      // android may provide about:blank + other internal transitions
      const url = req.url ?? '';
      if (!url || url.startsWith('about:blank')) return true;

      const decision = decideUrlAllowed({
        url,
        whitelistDomains: config.whitelistDomains,
        blacklistDomains: config.blacklistDomains,
      });

      if (decision.allowed) return true;

      const reason =
        decision.reason === 'blacklist'
          ? `Blocked (blacklist): ${decision.domain}`
          : `Blocked (not whitelisted): ${decision.domain}`;

      setBlockedBanner({ url, reason });
      onBlocked({ url, reason });
      onActivity();
      return false;
    },
    [config.blacklistDomains, config.whitelistDomains, onBlocked, onActivity],
  );

  const handleLoadStart = useCallback(
    (_evt: WebViewNavigationEvent) => {
      if (blockedBanner) setBlockedBanner(null);
      if (errorBanner) setErrorBanner(null);
    },
    [blockedBanner, errorBanner],
  );

  const handleError = useCallback(
    (evt: WebViewErrorEvent) => {
      const ne: any = evt?.nativeEvent ?? {};
      const urlStr = typeof ne.url === 'string' ? ne.url : uri;
      const banner = {
        url: urlStr,
        domain:
          typeof ne.domain === 'string'
            ? ne.domain
            : extractHostname(urlStr) ?? undefined,
        code: typeof ne.code === 'number' ? ne.code : undefined,
        description: typeof ne.description === 'string' ? ne.description : undefined,
      };
      setErrorBanner(banner);
      onLoadError(banner);
      onActivity();
    },
    [onActivity, onLoadError, uri],
  );

  const source = useMemo(() => ({ uri: normalizeUrl(uri || config.homeUrl) }), [uri, config.homeUrl]);

  return (
    <View style={styles.container} onTouchStart={onActivity}>
      {blockedBanner ? (
        <View style={styles.banner}>
          <Text style={styles.bannerTitle}>Navigation blocked</Text>
          <Text style={styles.bannerText} numberOfLines={2}>
            {blockedBanner.reason}
          </Text>
        </View>
      ) : null}
      <View style={styles.webWrap}>
        <WebView
          ref={webRef}
          source={source}
          javaScriptEnabled
          domStorageEnabled
          onNavigationStateChange={handleNavigationStateChange}
          onShouldStartLoadWithRequest={handleShouldStartLoad}
          onLoadStart={handleLoadStart}
          onError={handleError}
          allowsBackForwardNavigationGestures={!locked}
          setSupportMultipleWindows={false}
          incognito={false}
          startInLoadingState
        />

        {offline ? (
          <View style={styles.errorOverlay} pointerEvents="auto">
            <Text style={styles.errorTitle}>No internet connection</Text>
            <Text style={styles.errorText}>
              This device can’t reach the internet or DNS is failing, so websites won’t load.
            </Text>
            <Text style={styles.errorSubText}>Check Wi‑Fi/cellular, VPN/proxy, and “Private DNS”.</Text>
            <View style={styles.bannerActions}>
              <Pressable onPress={() => webRef.current?.reload()} style={styles.bannerBtn}>
                <Text style={styles.bannerBtnText}>Retry</Text>
              </Pressable>
              <Pressable
                onPress={onRequestHome}
                style={[styles.bannerBtn, styles.bannerBtnSecondary]}
              >
                <Text style={styles.bannerBtnText}>Home</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {!offline && errorBanner ? (
          <View style={styles.errorOverlay} pointerEvents="auto">
            <Text style={styles.errorTitle}>Error loading page</Text>
            <Text style={styles.errorText}>
              {errorBanner.description ?? 'Unknown error'}
              {typeof errorBanner.code === 'number' ? ` (code ${errorBanner.code})` : ''}
            </Text>
            {errorBanner.domain ? (
              <Text style={styles.errorSubText}>Host: {errorBanner.domain}</Text>
            ) : null}
            <Text style={styles.errorSubText} numberOfLines={2}>
              URL: {errorBanner.url}
            </Text>

            <View style={styles.bannerActions}>
              <Pressable onPress={() => webRef.current?.reload()} style={styles.bannerBtn}>
                <Text style={styles.bannerBtnText}>Retry</Text>
              </Pressable>
              <Pressable
                onPress={onRequestHome}
                style={[styles.bannerBtn, styles.bannerBtnSecondary]}
              >
                <Text style={styles.bannerBtnText}>Home</Text>
              </Pressable>
            </View>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0B1220' },
  banner: {
    backgroundColor: '#7F1D1D',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  bannerTitle: { color: '#fff', fontWeight: '900', marginBottom: 2 },
  bannerText: { color: 'rgba(255,255,255,0.9)', fontWeight: '600' },
  bannerActions: { flexDirection: 'row', gap: 10, marginTop: 8 },
  bannerBtn: {
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
  },
  bannerBtnSecondary: { backgroundColor: 'rgba(255,255,255,0.10)' },
  bannerBtnText: { color: '#fff', fontWeight: '900' },
  webWrap: { flex: 1 },
  errorOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#0B1220',
    padding: 14,
    justifyContent: 'center',
  },
  errorTitle: { color: '#fff', fontWeight: '900', fontSize: 18, marginBottom: 6 },
  errorText: { color: 'rgba(255,255,255,0.9)', fontWeight: '700', marginBottom: 10 },
  errorSubText: { color: 'rgba(255,255,255,0.65)', fontWeight: '600', marginTop: 4 },
});



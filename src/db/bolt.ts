import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import type { Bookmark, KioskConfig, KioskSettings, SessionLogEntry } from '../types';
import { PubSub } from '../utils/pubsub';
import { normalizeUrl } from '../utils/url';

type Events = {
  config: KioskConfig;
  settings: KioskSettings;
  logs: SessionLogEntry[];
};

const STORAGE_KEYS = {
  configById: (id: string) => `bolt:kiosk_configs:${id}`,
  settings: `bolt:kiosk_settings`,
  logs: `bolt:session_logs`,
};

const pubsub = new PubSub<Events>();

function now() {
  return Date.now();
}

function makeId(prefix: string) {
  return `${prefix}_${now()}_${Math.random().toString(16).slice(2)}`;
}

function makeBookmarkId() {
  return makeId('bm');
}

function normalizeConfig(raw: unknown, id: string): KioskConfig {
  const c = (raw ?? {}) as Partial<KioskConfig>;
  const bookmarksRaw = Array.isArray((c as any).bookmarks) ? ((c as any).bookmarks as any[]) : [];
  const bookmarks: Bookmark[] = bookmarksRaw
    .map((b) => (b ?? {}) as Record<string, unknown>)
    .map((b) => ({
      id: typeof b.id === 'string' && b.id.trim() ? b.id.trim() : makeBookmarkId(),
      title: typeof b.title === 'string' ? b.title.trim() : '',
      url: normalizeUrl(typeof b.url === 'string' ? b.url.trim() : ''),
    }))
    .filter((b) => b.title && b.url);

  const whitelistDomains = Array.isArray((c as any).whitelistDomains)
    ? ((c as any).whitelistDomains as unknown[]).filter((x) => typeof x === 'string')
    : [];
  const blacklistDomains = Array.isArray((c as any).blacklistDomains)
    ? ((c as any).blacklistDomains as unknown[]).filter((x) => typeof x === 'string')
    : [];

  const createdAt = typeof c.createdAt === 'number' ? c.createdAt : now();
  const updatedAt = typeof c.updatedAt === 'number' ? c.updatedAt : now();

  return {
    id: c.id ?? id,
    name: typeof c.name === 'string' && c.name.trim() ? c.name : 'Configuration',
    homeUrl: normalizeUrl(typeof c.homeUrl === 'string' ? c.homeUrl : 'https://google.com'),
    toolbarEnabled: typeof c.toolbarEnabled === 'boolean' ? c.toolbarEnabled : true,
    navigationButtonsEnabled:
      typeof c.navigationButtonsEnabled === 'boolean' ? c.navigationButtonsEnabled : true,
    refreshEnabled: typeof c.refreshEnabled === 'boolean' ? c.refreshEnabled : true,
    bookmarkBarEnabled: typeof c.bookmarkBarEnabled === 'boolean' ? c.bookmarkBarEnabled : false,
    bookmarks,
    remoteConfigEnabled: typeof c.remoteConfigEnabled === 'boolean' ? c.remoteConfigEnabled : false,
    remoteConfigUrl: typeof c.remoteConfigUrl === 'string' ? c.remoteConfigUrl : '',
    idleTimeoutSeconds: typeof c.idleTimeoutSeconds === 'number' ? c.idleTimeoutSeconds : 0,
    whitelistDomains: whitelistDomains as string[],
    blacklistDomains: blacklistDomains as string[],
    createdAt,
    updatedAt,
  };
}

export function getDeviceInfo(): SessionLogEntry['device'] {
  const constants: any = Platform.constants ?? {};
  return {
    platform: Platform.OS,
    platformVersion: Platform.Version,
    model: constants?.Model ?? constants?.model ?? constants?.Brand,
  };
}

export async function ensureDefaultData(): Promise<{
  config: KioskConfig;
  settings: KioskSettings;
}> {
  const settings = await getSettings();
  if (settings) {
    const config = await getConfig(settings.activeConfigId);
    if (config) return { config, settings };
  }

  const defaultConfig: KioskConfig = {
    id: 'default',
    name: 'Default Configuration',
    homeUrl: 'https://google.com',
    toolbarEnabled: true,
    navigationButtonsEnabled: true,
    refreshEnabled: true,
    bookmarkBarEnabled: false,
    bookmarks: [
      { id: makeBookmarkId(), title: 'Google', url: 'https://google.com' } satisfies Bookmark,
    ],
    remoteConfigEnabled: false,
    remoteConfigUrl: '',
    idleTimeoutSeconds: 0,
    whitelistDomains: [],
    blacklistDomains: [],
    createdAt: now(),
    updatedAt: now(),
  };

  const defaultSettings: KioskSettings = {
    activeConfigId: defaultConfig.id,
    adminPin: '1234',
    locked: false,
    updatedAt: now(),
  };

  await setConfig(defaultConfig);
  await setSettings(defaultSettings);
  await ensureLogsInitialized();

  return { config: defaultConfig, settings: defaultSettings };
}

async function ensureLogsInitialized() {
  const raw = await AsyncStorage.getItem(STORAGE_KEYS.logs);
  if (raw == null) {
    await AsyncStorage.setItem(STORAGE_KEYS.logs, JSON.stringify([]));
  }
}

export async function getConfig(id: string): Promise<KioskConfig | null> {
  const raw = await AsyncStorage.getItem(STORAGE_KEYS.configById(id));
  if (!raw) return null;
  const parsed = JSON.parse(raw) as unknown;
  const normalized = normalizeConfig(parsed, id);
  const normalizedRaw = JSON.stringify(normalized);
  if (normalizedRaw !== raw) {
    await AsyncStorage.setItem(STORAGE_KEYS.configById(id), normalizedRaw);
  }
  return normalized;
}

export async function setConfig(config: KioskConfig): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEYS.configById(config.id), JSON.stringify(config));
  pubsub.emit('config', config);
}

export async function updateConfig(
  id: string,
  patch: Partial<Omit<KioskConfig, 'id' | 'createdAt'>>,
): Promise<KioskConfig> {
  const existing = await getConfig(id);
  const base = existing ?? {
    id,
    name: 'Configuration',
    homeUrl: 'https://google.com',
    toolbarEnabled: true,
    navigationButtonsEnabled: true,
    refreshEnabled: true,
    bookmarkBarEnabled: false,
    bookmarks: [{ id: makeBookmarkId(), title: 'Google', url: 'https://google.com' } satisfies Bookmark],
    remoteConfigEnabled: false,
    remoteConfigUrl: '',
    idleTimeoutSeconds: 0,
    whitelistDomains: [],
    blacklistDomains: [],
    createdAt: now(),
    updatedAt: now(),
  };

  const next: KioskConfig = {
    ...base,
    ...patch,
    bookmarks: patch.bookmarks ?? base.bookmarks,
    whitelistDomains: patch.whitelistDomains ?? base.whitelistDomains,
    blacklistDomains: patch.blacklistDomains ?? base.blacklistDomains,
    updatedAt: now(),
  };
  await setConfig(next);
  return next;
}

export async function getSettings(): Promise<KioskSettings | null> {
  const raw = await AsyncStorage.getItem(STORAGE_KEYS.settings);
  if (!raw) return null;
  return JSON.parse(raw) as KioskSettings;
}

export async function setSettings(settings: KioskSettings): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
  pubsub.emit('settings', settings);
}

export async function updateSettings(
  patch: Partial<Omit<KioskSettings, 'updatedAt'>>,
): Promise<KioskSettings> {
  const existing = (await getSettings()) ?? {
    activeConfigId: 'default',
    adminPin: '1234',
    locked: false,
    updatedAt: now(),
  };
  const next: KioskSettings = { ...existing, ...patch, updatedAt: now() };
  await setSettings(next);
  return next;
}

export async function getLogs(): Promise<SessionLogEntry[]> {
  const raw = await AsyncStorage.getItem(STORAGE_KEYS.logs);
  if (!raw) return [];
  return JSON.parse(raw) as SessionLogEntry[];
}

export async function appendLog(
  entry: Omit<SessionLogEntry, 'id' | 'timestamp' | 'device'> & {
    timestamp?: number;
    device?: SessionLogEntry['device'];
  },
): Promise<SessionLogEntry> {
  await ensureLogsInitialized();
  const existing = await getLogs();

  const full: SessionLogEntry = {
    id: makeId('log'),
    timestamp: entry.timestamp ?? now(),
    device: entry.device ?? getDeviceInfo(),
    action: entry.action,
    url: entry.url,
    detail: entry.detail,
  };

  const next = [...existing, full];
  await AsyncStorage.setItem(STORAGE_KEYS.logs, JSON.stringify(next));
  pubsub.emit('logs', next);
  return full;
}

export async function clearLogs(): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEYS.logs, JSON.stringify([]));
  pubsub.emit('logs', []);
}

export function subscribeConfig(listener: (config: KioskConfig) => void): () => void {
  return pubsub.subscribe('config', listener);
}

export function subscribeSettings(listener: (settings: KioskSettings) => void): () => void {
  return pubsub.subscribe('settings', listener);
}

export function subscribeLogs(listener: (logs: SessionLogEntry[]) => void): () => void {
  return pubsub.subscribe('logs', listener);
}



import type { Bookmark, KioskConfig } from '../types';
import { normalizeDomain, normalizeUrl } from './url';

export type KioskConfigJson = Partial<{
  name: string;
  homeUrl: string;
  toolbarEnabled: boolean;
  navigationButtonsEnabled: boolean;
  refreshEnabled: boolean;
  bookmarkBarEnabled: boolean;
  bookmarks: Array<Partial<Bookmark>>;
  remoteConfigEnabled: boolean;
  remoteConfigUrl: string;
  idleTimeoutSeconds: number;
  whitelistDomains: string[];
  blacklistDomains: string[];
}>;

function asBool(v: unknown, fallback: boolean): boolean {
  return typeof v === 'boolean' ? v : fallback;
}

function asNumber(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function asString(v: unknown, fallback: string): string {
  return typeof v === 'string' ? v : fallback;
}

function asStringArray(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return v.filter((x) => typeof x === 'string') as string[];
}

function makeBookmarkId() {
  return `bm_${Date.now()}_${Math.random().toString(16).slice(2)}`;
}

export function exportConfigToJson(config: KioskConfig): KioskConfigJson {
  return {
    name: config.name,
    homeUrl: config.homeUrl,
    toolbarEnabled: config.toolbarEnabled,
    navigationButtonsEnabled: config.navigationButtonsEnabled,
    refreshEnabled: config.refreshEnabled,
    bookmarkBarEnabled: config.bookmarkBarEnabled,
    bookmarks: (config.bookmarks ?? []).map((b) => ({ id: b.id, title: b.title, url: b.url })),
    remoteConfigEnabled: !!config.remoteConfigEnabled,
    remoteConfigUrl: config.remoteConfigUrl ?? '',
    idleTimeoutSeconds: config.idleTimeoutSeconds,
    whitelistDomains: config.whitelistDomains,
    blacklistDomains: config.blacklistDomains,
  };
}

export function sanitizeConfigJson(args: {
  input: unknown;
  current: KioskConfig;
}): Partial<Omit<KioskConfig, 'id' | 'createdAt'>> {
  const obj = (args.input ?? {}) as Record<string, unknown>;
  const current = args.current;

  const bookmarksRaw = Array.isArray(obj.bookmarks) ? obj.bookmarks : [];
  const bookmarks: Bookmark[] = bookmarksRaw
    .map((b) => (b ?? {}) as Record<string, unknown>)
    .map((b) => ({
      id: typeof b.id === 'string' && b.id.trim() ? b.id.trim() : makeBookmarkId(),
      title: asString(b.title, '').trim(),
      url: normalizeUrl(asString(b.url, '').trim()),
    }))
    .filter((b) => b.title && b.url);

  return {
    name: asString(obj.name, current.name),
    homeUrl: normalizeUrl(asString(obj.homeUrl, current.homeUrl ?? '')),
    toolbarEnabled: asBool(obj.toolbarEnabled, current.toolbarEnabled),
    navigationButtonsEnabled: asBool(
      obj.navigationButtonsEnabled,
      current.navigationButtonsEnabled,
    ),
    refreshEnabled: asBool(obj.refreshEnabled, current.refreshEnabled),
    bookmarkBarEnabled: asBool(obj.bookmarkBarEnabled, current.bookmarkBarEnabled),
    bookmarks,
    remoteConfigEnabled: asBool(obj.remoteConfigEnabled, !!current.remoteConfigEnabled),
    remoteConfigUrl: normalizeUrl(asString(obj.remoteConfigUrl, current.remoteConfigUrl ?? '')),
    idleTimeoutSeconds: asNumber(obj.idleTimeoutSeconds, current.idleTimeoutSeconds),
    whitelistDomains: asStringArray(obj.whitelistDomains).map(normalizeDomain).filter(Boolean),
    blacklistDomains: asStringArray(obj.blacklistDomains).map(normalizeDomain).filter(Boolean),
  };
}



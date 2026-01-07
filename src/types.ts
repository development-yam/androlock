export type KioskTab = 'kiosk' | 'settings' | 'logs';

export type LogActionType =
  | 'Navigate'
  | 'Blocked'
  | 'Error'
  | 'ConfigSync'
  | 'Refresh'
  | 'Home'
  | 'Lock'
  | 'Unlock'
  | 'ResetToHome';

export type Bookmark = {
  id: string;
  title: string;
  url: string;
};

export type KioskConfig = {
  id: string;
  name: string;
  homeUrl: string;
  toolbarEnabled: boolean;
  navigationButtonsEnabled: boolean;
  refreshEnabled: boolean;
  bookmarkBarEnabled: boolean;
  bookmarks: Bookmark[];
  remoteConfigEnabled: boolean;
  remoteConfigUrl: string;
  idleTimeoutSeconds: number; // 0 = disabled
  whitelistDomains: string[]; // empty = allow all (except blacklist)
  blacklistDomains: string[]; // always enforced
  createdAt: number;
  updatedAt: number;
};

export type KioskSettings = {
  activeConfigId: string;
  adminPin: string;
  locked: boolean;
  updatedAt: number;
};

export type SessionLogEntry = {
  id: string;
  action: LogActionType;
  timestamp: number;
  url?: string;
  detail?: string;
  device: {
    platform: string;
    platformVersion: string | number;
    model?: string;
  };
};



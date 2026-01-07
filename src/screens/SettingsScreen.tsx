import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import type { Bookmark, KioskConfig, KioskSettings } from '../types';
import { exportConfigToJson, sanitizeConfigJson } from '../utils/configJson';
import { fetchJsonWithTimeout } from '../utils/fetchJson';
import { normalizeDomain, normalizeUrl } from '../utils/url';

type Props = {
  config: KioskConfig;
  settings: KioskSettings;
  onUpdateConfig: (patch: Partial<Omit<KioskConfig, 'id' | 'createdAt'>>) => Promise<void>;
  onUpdateSettings: (patch: Partial<Omit<KioskSettings, 'updatedAt'>>) => Promise<void>;
};

export function SettingsScreen({ config, settings, onUpdateConfig, onUpdateSettings }: Props) {
  const [adminAuthed, setAdminAuthed] = useState(false);
  const [pinInput, setPinInput] = useState('');

  const [newPin, setNewPin] = useState('');
  const [newPinConfirm, setNewPinConfirm] = useState('');

  const [domainDraftAllow, setDomainDraftAllow] = useState('');
  const [domainDraftBlock, setDomainDraftBlock] = useState('');

  const [bookmarkTitleDraft, setBookmarkTitleDraft] = useState('');
  const [bookmarkUrlDraft, setBookmarkUrlDraft] = useState('');

  const [configJsonDraft, setConfigJsonDraft] = useState('');
  const [remoteUrlDraft, setRemoteUrlDraft] = useState(config.remoteConfigUrl ?? '');
  const [remoteBusy, setRemoteBusy] = useState(false);

  const allowDomains = useMemo(() => config.whitelistDomains ?? [], [config.whitelistDomains]);
  const blockDomains = useMemo(() => config.blacklistDomains ?? [], [config.blacklistDomains]);
  const bookmarks = useMemo(() => config.bookmarks ?? [], [config.bookmarks]);
  const placeholderTextColor = 'rgba(255,255,255,0.45)';
  const selectionColor = '#38BDF8';

  useEffect(() => {
    // When admin is not actively editing settings, keep draft in sync with saved config.
    if (!adminAuthed) setRemoteUrlDraft(config.remoteConfigUrl ?? '');
  }, [adminAuthed, config.remoteConfigUrl]);

  function requireAdmin(): boolean {
    if (adminAuthed) return true;
    Alert.alert('Admin required', 'Enter your admin PIN to unlock admin settings.');
    return false;
  }

  async function authenticate() {
    if (pinInput.trim() === settings.adminPin) {
      setAdminAuthed(true);
      setPinInput('');
      return;
    }
    Alert.alert('Incorrect PIN', 'The admin PIN you entered is not correct.');
  }

  async function handleSaveNewPin() {
    if (!requireAdmin()) return;
    const a = newPin.trim();
    const b = newPinConfirm.trim();
    if (!a || a.length < 4) {
      Alert.alert('Invalid PIN', 'PIN must be at least 4 digits.');
      return;
    }
    if (a !== b) {
      Alert.alert('PIN mismatch', 'New PIN and confirmation do not match.');
      return;
    }
    await onUpdateSettings({ adminPin: a });
    setNewPin('');
    setNewPinConfirm('');
    Alert.alert('Saved', 'Admin PIN updated.');
  }

  async function addDomain(list: 'allow' | 'block') {
    if (!requireAdmin()) return;
    const raw = list === 'allow' ? domainDraftAllow : domainDraftBlock;
    const d = normalizeDomain(raw);
    if (!d) return;

    if (list === 'allow') {
      const next = Array.from(new Set([...allowDomains, d])).sort();
      await onUpdateConfig({ whitelistDomains: next });
      setDomainDraftAllow('');
    } else {
      const next = Array.from(new Set([...blockDomains, d])).sort();
      await onUpdateConfig({ blacklistDomains: next });
      setDomainDraftBlock('');
    }
  }

  async function removeDomain(list: 'allow' | 'block', domain: string) {
    if (!requireAdmin()) return;
    if (list === 'allow') {
      await onUpdateConfig({ whitelistDomains: allowDomains.filter((d) => d !== domain) });
    } else {
      await onUpdateConfig({ blacklistDomains: blockDomains.filter((d) => d !== domain) });
    }
  }

  function makeBookmarkId() {
    return `bm_${Date.now()}_${Math.random().toString(16).slice(2)}`;
  }

  async function addBookmark() {
    if (!requireAdmin()) return;
    const title = bookmarkTitleDraft.trim();
    const url = normalizeUrl(bookmarkUrlDraft);
    if (!title) {
      Alert.alert('Missing title', 'Please enter a bookmark title.');
      return;
    }
    if (!url) {
      Alert.alert('Missing URL', 'Please enter a bookmark URL.');
      return;
    }

    const next: Bookmark[] = [
      ...bookmarks,
      {
        id: makeBookmarkId(),
        title,
        url,
      },
    ];
    await onUpdateConfig({ bookmarks: next });
    setBookmarkTitleDraft('');
    setBookmarkUrlDraft('');
  }

  async function removeBookmark(id: string) {
    if (!requireAdmin()) return;
    await onUpdateConfig({ bookmarks: bookmarks.filter((b) => b.id !== id) });
  }

  function exportJsonToEditor() {
    if (!requireAdmin()) return;
    const json = exportConfigToJson(config);
    setConfigJsonDraft(JSON.stringify(json, null, 2));
    Alert.alert('Exported', 'Current configuration JSON has been loaded into the editor below.');
  }

  async function applyJsonFromEditor() {
    if (!requireAdmin()) return;
    const raw = configJsonDraft.trim();
    if (!raw) {
      Alert.alert('Missing JSON', 'Paste a JSON config first.');
      return;
    }
    try {
      const parsed = JSON.parse(raw) as unknown;
      const patch = sanitizeConfigJson({ input: parsed, current: config });
      await onUpdateConfig(patch);
      Alert.alert('Applied', 'JSON configuration applied successfully.');
    } catch (e: any) {
      Alert.alert('Invalid JSON', e?.message ? String(e.message) : 'Could not parse JSON.');
    }
  }

  async function fetchRemoteIntoEditor() {
    if (!requireAdmin()) return;
    const url = normalizeUrl(remoteUrlDraft);
    if (!url) {
      Alert.alert('Missing URL', 'Enter a remote config URL first.');
      return;
    }
    setRemoteBusy(true);
    try {
      const json = await fetchJsonWithTimeout<unknown>(url, 8000);
      setConfigJsonDraft(JSON.stringify(json, null, 2));
      await onUpdateConfig({ remoteConfigUrl: url });
      Alert.alert('Fetched', 'Remote JSON loaded into the editor. Press “Apply JSON” to apply.');
    } catch (e: any) {
      Alert.alert('Fetch failed', e?.message ? String(e.message) : 'Could not fetch remote JSON.');
    } finally {
      setRemoteBusy(false);
    }
  }

  async function fetchAndApplyRemote() {
    if (!requireAdmin()) return;
    const url = normalizeUrl(remoteUrlDraft);
    if (!url) {
      Alert.alert('Missing URL', 'Enter a remote config URL first.');
      return;
    }
    setRemoteBusy(true);
    try {
      const json = await fetchJsonWithTimeout<unknown>(url, 8000);
      setConfigJsonDraft(JSON.stringify(json, null, 2));
      const patch = sanitizeConfigJson({ input: json, current: config });
      await onUpdateConfig({ ...patch, remoteConfigUrl: url });
      Alert.alert('Applied', 'Remote JSON configuration applied successfully.');
    } catch (e: any) {
      Alert.alert('Fetch failed', e?.message ? String(e.message) : 'Could not fetch remote JSON.');
    } finally {
      setRemoteBusy(false);
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.h1}>Admin Settings</Text>

      {!adminAuthed ? (
        <View style={styles.card}>
          <Text style={styles.label}>Admin Settings Access</Text>
          <Text style={styles.muted}>
            Kiosk mode:{' '}
            <Text style={styles.mutedStrong}>{settings.locked ? 'LOCKED' : 'UNLOCKED'}</Text>
          </Text>
          <Text style={styles.muted}>
            Admin settings:{' '}
            <Text style={styles.mutedStrong}>LOCKED</Text>
          </Text>

          <Text style={[styles.label, styles.mt8]}>Admin PIN</Text>
          <TextInput
            value={pinInput}
            onChangeText={setPinInput}
            secureTextEntry
            placeholder="Enter PIN"
            placeholderTextColor={placeholderTextColor}
            selectionColor={selectionColor}
            keyboardType="number-pad"
            style={styles.input}
          />
          <Pressable onPress={authenticate} style={styles.primaryBtn}>
            <Text style={styles.primaryBtnText}>Unlock Admin Settings</Text>
          </Pressable>
          <Text style={styles.muted}>Admin access is required to change configuration.</Text>
        </View>
      ) : (
        <View style={styles.card}>
          <Text style={styles.label}>Admin Settings Access</Text>
          <Text style={styles.muted}>
            Kiosk mode:{' '}
            <Text style={styles.mutedStrong}>{settings.locked ? 'LOCKED' : 'UNLOCKED'}</Text>
          </Text>
          <Text style={styles.muted}>
            Admin settings:{' '}
            <Text style={styles.mutedStrong}>UNLOCKED</Text>
          </Text>
        </View>
      )}

      <View style={styles.card}>
        <Text style={styles.h2}>Configuration</Text>
        <Row label="Configuration name">
          <TextInput
            value={config.name}
            onChangeText={(t) => onUpdateConfig({ name: t })}
            editable={adminAuthed}
            placeholder="Name"
            placeholderTextColor={placeholderTextColor}
            selectionColor={selectionColor}
            style={styles.input}
          />
        </Row>
        <Row label="Home URL">
          <TextInput
            value={config.homeUrl}
            onChangeText={(t) => onUpdateConfig({ homeUrl: normalizeUrl(t) })}
            editable={adminAuthed}
            placeholder="https://example.com"
            placeholderTextColor={placeholderTextColor}
            selectionColor={selectionColor}
            style={styles.input}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
          />
        </Row>
      </View>

      <View style={styles.card}>
        <Text style={styles.h2}>Feature Toggles</Text>
        <ToggleRow
          label="Toolbar"
          value={config.toolbarEnabled}
          onValueChange={(v) => onUpdateConfig({ toolbarEnabled: v })}
          disabled={!adminAuthed}
        />
        <ToggleRow
          label="Navigation buttons"
          value={config.navigationButtonsEnabled}
          onValueChange={(v) => onUpdateConfig({ navigationButtonsEnabled: v })}
          disabled={!adminAuthed}
        />
        <ToggleRow
          label="Refresh button"
          value={config.refreshEnabled}
          onValueChange={(v) => onUpdateConfig({ refreshEnabled: v })}
          disabled={!adminAuthed}
        />
        <ToggleRow
          label="Bookmark bar (Kiosk)"
          value={config.bookmarkBarEnabled}
          onValueChange={(v) => onUpdateConfig({ bookmarkBarEnabled: v })}
          disabled={!adminAuthed}
        />
        <Row label="Idle timeout (seconds, 0 disables)">
          <TextInput
            value={String(config.idleTimeoutSeconds ?? 0)}
            onChangeText={(t) => {
              const n = Number(t.replace(/[^\d]/g, ''));
              onUpdateConfig({ idleTimeoutSeconds: Number.isFinite(n) ? n : 0 });
            }}
            editable={adminAuthed}
            placeholder="0"
            placeholderTextColor={placeholderTextColor}
            selectionColor={selectionColor}
            style={styles.input}
            keyboardType="number-pad"
          />
        </Row>
      </View>

      <View style={styles.card}>
        <Text style={styles.h2}>Bookmarks</Text>
        <Text style={styles.muted}>Shown in Kiosk mode when Bookmark bar is enabled.</Text>

        <Row label="Bookmark title">
          <TextInput
            value={bookmarkTitleDraft}
            onChangeText={setBookmarkTitleDraft}
            editable={adminAuthed}
            placeholder="e.g. Company Portal"
            placeholderTextColor={placeholderTextColor}
            selectionColor={selectionColor}
            style={styles.input}
          />
        </Row>
        <Row label="Bookmark URL">
          <TextInput
            value={bookmarkUrlDraft}
            onChangeText={setBookmarkUrlDraft}
            editable={adminAuthed}
            placeholder="https://example.com"
            placeholderTextColor={placeholderTextColor}
            selectionColor={selectionColor}
            style={styles.input}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
          />
        </Row>

        <Pressable
          onPress={addBookmark}
          style={[styles.primaryBtn, !adminAuthed ? styles.primaryBtnDisabled : null]}
          disabled={!adminAuthed}
        >
          <Text style={styles.primaryBtnText}>Add Bookmark</Text>
        </Pressable>

        {bookmarks.length === 0 ? (
          <Text style={styles.muted}>No bookmarks yet.</Text>
        ) : (
          bookmarks.map((b) => (
            <BookmarkPill
              key={`bm:${b.id}`}
              title={b.title}
              url={b.url}
              onRemove={() => removeBookmark(b.id)}
            />
          ))
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.h2}>Import / Export (JSON)</Text>
        <Text style={styles.muted}>
          Paste a JSON config here to apply settings, or export the current config.
        </Text>

        <View style={styles.jsonActions}>
          <Pressable
            onPress={exportJsonToEditor}
            style={[styles.smallBtn, !adminAuthed ? styles.smallBtnDisabled : null]}
            disabled={!adminAuthed}
          >
            <Text style={styles.smallBtnText}>Export current</Text>
          </Pressable>
          <Pressable
            onPress={applyJsonFromEditor}
            style={[styles.smallBtn, !adminAuthed ? styles.smallBtnDisabled : null]}
            disabled={!adminAuthed}
          >
            <Text style={styles.smallBtnText}>Apply JSON</Text>
          </Pressable>
        </View>

        <TextInput
          value={configJsonDraft}
          onChangeText={setConfigJsonDraft}
          editable={adminAuthed}
          placeholder={`{\n  "homeUrl": "https://example.com",\n  "toolbarEnabled": true\n}`}
          placeholderTextColor={placeholderTextColor}
          selectionColor={selectionColor}
          style={[styles.input, styles.jsonInput]}
          multiline
          autoCapitalize="none"
          autoCorrect={false}
        />
      </View>

      <View style={styles.card}>
        <Text style={styles.h2}>Remote JSON Config</Text>
        <Text style={styles.muted}>Fetch configuration from an endpoint and apply it.</Text>

        <ToggleRow
          label="Enable remote config"
          value={config.remoteConfigEnabled}
          onValueChange={(v) => onUpdateConfig({ remoteConfigEnabled: v })}
          disabled={!adminAuthed}
        />

        <Row label="Remote config URL">
          <TextInput
            value={remoteUrlDraft}
            onChangeText={setRemoteUrlDraft}
            editable={adminAuthed && !remoteBusy}
            placeholder="https://example.com/kiosk-config.json"
            placeholderTextColor={placeholderTextColor}
            selectionColor={selectionColor}
            style={styles.input}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
          />
        </Row>

        <View style={styles.jsonActions}>
          <Pressable
            onPress={fetchRemoteIntoEditor}
            style={[styles.smallBtn, !adminAuthed || remoteBusy ? styles.smallBtnDisabled : null]}
            disabled={!adminAuthed || remoteBusy}
          >
            <Text style={styles.smallBtnText}>Fetch → editor</Text>
          </Pressable>
          <Pressable
            onPress={fetchAndApplyRemote}
            style={[styles.smallBtn, !adminAuthed || remoteBusy ? styles.smallBtnDisabled : null]}
            disabled={!adminAuthed || remoteBusy}
          >
            <Text style={styles.smallBtnText}>Fetch & Apply</Text>
          </Pressable>
        </View>

        {remoteBusy ? <Text style={styles.muted}>Fetching…</Text> : null}
      </View>

      <View style={styles.card}>
        <Text style={styles.h2}>Admin PIN</Text>
        <Row label="New PIN">
          <TextInput
            value={newPin}
            onChangeText={setNewPin}
            secureTextEntry
            editable={adminAuthed}
            placeholder="New PIN"
            placeholderTextColor={placeholderTextColor}
            selectionColor={selectionColor}
            keyboardType="number-pad"
            style={styles.input}
          />
        </Row>
        <Row label="Confirm new PIN">
          <TextInput
            value={newPinConfirm}
            onChangeText={setNewPinConfirm}
            secureTextEntry
            editable={adminAuthed}
            placeholder="Confirm PIN"
            placeholderTextColor={placeholderTextColor}
            selectionColor={selectionColor}
            keyboardType="number-pad"
            style={styles.input}
          />
        </Row>
        <Pressable
          onPress={handleSaveNewPin}
          style={[styles.primaryBtn, !adminAuthed ? styles.primaryBtnDisabled : null]}
          disabled={!adminAuthed}
        >
          <Text style={styles.primaryBtnText}>Save PIN</Text>
        </Pressable>
      </View>

      <View style={styles.card}>
        <Text style={styles.h2}>Allowed Domains (Whitelist)</Text>
        <Text style={styles.muted}>
          Empty whitelist = all domains allowed (except blacklist).
        </Text>
        <View style={styles.domainRow}>
          <TextInput
            value={domainDraftAllow}
            onChangeText={setDomainDraftAllow}
            editable={adminAuthed}
            placeholder='e.g. "example.com"'
            placeholderTextColor={placeholderTextColor}
            selectionColor={selectionColor}
            style={[styles.input, styles.inputFlex]}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Pressable
            onPress={() => addDomain('allow')}
            style={[styles.smallBtn, !adminAuthed ? styles.smallBtnDisabled : null]}
            disabled={!adminAuthed}
          >
            <Text style={styles.smallBtnText}>Add</Text>
          </Pressable>
        </View>
        {allowDomains.length === 0 ? (
          <Text style={styles.muted}>No allowed domains set.</Text>
        ) : (
          allowDomains.map((d) => (
            <DomainPill key={`allow:${d}`} domain={d} onRemove={() => removeDomain('allow', d)} />
          ))
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.h2}>Blocked Domains (Blacklist)</Text>
        <Text style={styles.muted}>Blacklist takes precedence over whitelist.</Text>
        <View style={styles.domainRow}>
          <TextInput
            value={domainDraftBlock}
            onChangeText={setDomainDraftBlock}
            editable={adminAuthed}
            placeholder='e.g. "facebook.com"'
            placeholderTextColor={placeholderTextColor}
            selectionColor={selectionColor}
            style={[styles.input, styles.inputFlex]}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Pressable
            onPress={() => addDomain('block')}
            style={[styles.smallBtn, !adminAuthed ? styles.smallBtnDisabled : null]}
            disabled={!adminAuthed}
          >
            <Text style={styles.smallBtnText}>Add</Text>
          </Pressable>
        </View>
        {blockDomains.length === 0 ? (
          <Text style={styles.muted}>No blocked domains set.</Text>
        ) : (
          blockDomains.map((d) => (
            <DomainPill key={`block:${d}`} domain={d} onRemove={() => removeDomain('block', d)} />
          ))
        )}
      </View>
    </ScrollView>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      {children}
    </View>
  );
}

function ToggleRow({
  label,
  value,
  onValueChange,
  disabled,
}: {
  label: string;
  value: boolean;
  onValueChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <View style={styles.toggleRow}>
      <Text style={styles.label}>{label}</Text>
      <Switch value={value} onValueChange={onValueChange} disabled={disabled} />
    </View>
  );
}

function DomainPill({ domain, onRemove }: { domain: string; onRemove: () => void }) {
  return (
    <View style={styles.pill}>
      <Text style={styles.pillText}>{domain}</Text>
      <Pressable onPress={onRemove} style={styles.pillRemove}>
        <Text style={styles.pillRemoveText}>Remove</Text>
      </Pressable>
    </View>
  );
}

function BookmarkPill({
  title,
  url,
  onRemove,
}: {
  title: string;
  url: string;
  onRemove: () => void;
}) {
  return (
    <View style={styles.pill}>
      <View style={styles.bookmarkTextWrap}>
        <Text style={styles.pillText} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.pillSubText} numberOfLines={1}>
          {url}
        </Text>
      </View>
      <Pressable onPress={onRemove} style={styles.pillRemove}>
        <Text style={styles.pillRemoveText}>Remove</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0B1220' },
  content: { padding: 14, paddingBottom: 24, gap: 12 },
  h1: { color: '#fff', fontSize: 20, fontWeight: '900' },
  h2: { color: '#fff', fontSize: 16, fontWeight: '900', marginBottom: 8 },
  card: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    gap: 10,
  },
  row: { gap: 6 },
  label: { color: 'rgba(255,255,255,0.82)', fontSize: 12, fontWeight: '800' },
  mt8: { marginTop: 8 },
  input: {
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#fff',
    fontWeight: '700',
  },
  inputFlex: { flex: 1 },
  muted: { color: 'rgba(255,255,255,0.7)', fontWeight: '600' },
  mutedStrong: { color: '#fff', fontWeight: '900' },
  primaryBtn: {
    backgroundColor: '#111827',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryBtnDisabled: { backgroundColor: 'rgba(255,255,255,0.12)' },
  primaryBtnText: { color: '#fff', fontWeight: '900' },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  domainRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  jsonActions: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  jsonInput: { minHeight: 160, textAlignVertical: 'top' },
  smallBtn: {
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  smallBtnDisabled: { backgroundColor: 'rgba(255,255,255,0.08)' },
  smallBtnText: { color: '#fff', fontWeight: '900' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.10)',
  },
  pillText: { color: '#fff', fontWeight: '800' },
  pillSubText: { color: 'rgba(255,255,255,0.7)', fontWeight: '700', marginTop: 2, fontSize: 12 },
  bookmarkTextWrap: { flex: 1, paddingRight: 12 },
  pillRemove: {
    backgroundColor: 'rgba(239,68,68,0.28)',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
  },
  pillRemoveText: { color: '#fff', fontWeight: '900', fontSize: 12 },
});



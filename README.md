## Androlock (Kiosk WebView Browser)

Androlock is a **kiosk-mode WebView browser** with:

- **Kiosk browser**: home URL, URL bar, back/forward, refresh, real-time URL tracking
- **Lockdown mode**: PIN-protected lock/unlock, blocks hardware back-exit, hides system UI (Android immersive)
- **Admin settings**: configurable home URL + toggles + idle timeout + whitelist/blacklist domains
- **Config import/export**: paste/export JSON in Admin Settings to apply settings quickly
- **Bookmarks**: optional bookmark bar in Kiosk mode, managed by admin
- **Session logs**: navigation/blocked/lock/unlock/home/refresh/reset-to-home with timestamps, stored persistently

### Defaults

- **Admin PIN**: `1234`
- **Home URL**: `https://google.com`

### Tabs

- **Kiosk**: primary browser view
- **Settings**: admin-only configuration (requires PIN)
- **Logs**: last 100 entries shown (all entries persisted)

### URL Filtering

- **Blacklist**: always blocks (takes precedence)
- **Whitelist**: if empty, all domains are allowed; otherwise only listed domains (and subdomains) are allowed
- **Domain format**: `example.com` (no scheme required)

### Android kiosk hardening (recommended)

When **locked**, Androlock enables immersive fullscreen and attempts to enter **Android Lock Task mode** (screen pinning / kiosk) so users can’t leave via Home/Recents without exiting lock mode.

To **unlock** while locked (when the toolbar is hidden), use the secret gesture:

- Tap the **bottom-right corner 5 times** → enter admin PIN to unlock.

For **true kiosk/anchoring**, OS/MDM policy still matters:

- **Screen pinning** (manual): Android Settings → Security → Screen pinning, then pin Androlock in the app switcher.
- **Android Enterprise / MDM**: set Androlock as the dedicated device kiosk app (single-app mode).

### “Bolt Database” note

This project currently ships with a **local Bolt-like adapter** (`AsyncStorage` + subscriptions) so configs/settings/logs persist and update in real-time in-app. If you want a real backend (Postgres/RLS/subscriptions), wire `src/db/bolt.ts` to your Bolt/Supabase client and keep the same API surface.

---

## Configuration Reference (Full Options)

There are **two persisted objects**:

- **Kiosk settings** (global): admin PIN + current lock state
- **Kiosk config** (behavior): home URL, UI toggles, bookmarks, filters, remote config, etc.

### Kiosk Settings (global)

Stored in the app and **not currently exportable** via the JSON editor (by design, so a config can’t silently change your PIN).

- **adminPin** (`string`)
  - Default: `1234`
  - Used for: unlocking admin settings, locking/unlocking kiosk mode
- **locked** (`boolean`)
  - `true` = kiosk lockdown enabled (Android immersive + lock task)
  - `false` = normal mode

### Kiosk Config (JSON import/export)

This is what you paste/fetch/export in **Admin Settings → Import / Export (JSON)**.

#### Supported fields

- **name** (`string`)
  - Human-friendly configuration name
- **homeUrl** (`string`)
  - Example: `"https://www.google.com"`
  - If you paste `"google.com"` it will be normalized to `https://google.com`
- **toolbarEnabled** (`boolean`)
  - Shows/hides the toolbar (URL bar + nav buttons + refresh + lock/unlock)
- **navigationButtonsEnabled** (`boolean`)
  - Enables/disables Back/Forward buttons
- **refreshEnabled** (`boolean`)
  - Enables/disables Refresh button
- **bookmarkBarEnabled** (`boolean`)
  - Shows/hides bookmark bar in kiosk mode
- **bookmarks** (`Array<{ id?: string, title: string, url: string }>` )
  - `id` optional (generated if omitted)
  - URLs are normalized the same way as `homeUrl`
- **idleTimeoutSeconds** (`number`)
  - `0` disables idle timeout
  - `> 0` auto-resets to `homeUrl` after N seconds of inactivity
- **whitelistDomains** (`string[]`)
  - Empty list means **allow all** (except blacklist)
  - Example: `["example.com", "google.com"]`
  - Subdomains are included (e.g. `mail.google.com` matches `google.com`)
- **blacklistDomains** (`string[]`)
  - Always blocks, even if whitelisted
- **remoteConfigEnabled** (`boolean`)
  - If enabled and `remoteConfigUrl` set, the app will fetch/apply remote config on startup
- **remoteConfigUrl** (`string`)
  - Example: `"https://your-domain.com/kiosk-config.json"`

#### Ignored fields

These are ignored if present in your JSON:

- `id`, `createdAt`, `updatedAt`

### Remote JSON Config (endpoint)

In **Admin Settings → Remote JSON Config**, you can set:

- **Remote config URL**
- **Fetch → editor** (loads remote JSON into the editor)
- **Fetch & Apply**
- **Enable remote config** (auto apply on app start)

#### Endpoint requirements

- Must return JSON with `Content-Type: application/json`
- Must be reachable from the device (DNS + internet)
- HTTPS recommended (HTTP allowed if your Android build allows cleartext)

### Example config JSON

```json
{
  "name": "Store Kiosk",
  "homeUrl": "https://www.google.com",
  "toolbarEnabled": true,
  "navigationButtonsEnabled": true,
  "refreshEnabled": true,
  "bookmarkBarEnabled": true,
  "bookmarks": [
    { "title": "Google", "url": "https://www.google.com" },
    { "title": "Support", "url": "https://example.com/support" }
  ],
  "idleTimeoutSeconds": 120,
  "whitelistDomains": ["google.com", "example.com"],
  "blacklistDomains": ["facebook.com"],
  "remoteConfigEnabled": false,
  "remoteConfigUrl": ""
}
```

---

## Deploying to Obtainium (GitHub Releases + GitHub Actions)

Obtainium can track and update your app from **GitHub Releases**. This repo includes a GitHub Actions workflow that:

- Builds a **signed release APK**
- Uploads it as a **Release asset** when you push a tag like `v1.2.3`

### 1) Create an Android release keystore (one-time)

Run this locally (from repo root):

```bash
keytool -genkeypair -v \
  -keystore android/app/release.keystore \
  -alias androlock \
  -keyalg RSA -keysize 2048 -validity 10000
```

### 2) Add GitHub repo secrets

In GitHub → **Settings → Secrets and variables → Actions**, add:

- **ANDROID_KEYSTORE_BASE64**: base64 of `android/app/release.keystore`
- **ANDROID_KEYSTORE_PASSWORD**: keystore password
- **ANDROID_KEY_ALIAS**: key alias (e.g. `androlock`)
- **ANDROID_KEY_PASSWORD**: key password

To create the base64 value on macOS:

```bash
base64 -i android/app/release.keystore | pbcopy
```

### 3) Publish a release (tag push)

Each release must have an increased Android `versionCode`.

- Update `android/app/build.gradle` → `versionCode` and `versionName`
- Then tag + push:

```bash
git tag v1.0.1
git push origin v1.0.1
```

GitHub Actions will build and upload `androlock-v1.0.1.apk` to the GitHub Release.

### 4) Add to Obtainium

In Obtainium:

- Add app → GitHub
- Select your repo
- Choose the APK asset (e.g. `androlock-v1.0.1.apk`)

---

This is a new [**React Native**](https://reactnative.dev) project, bootstrapped using [`@react-native-community/cli`](https://github.com/react-native-community/cli).

# Getting Started

> **Note**: Make sure you have completed the [Set Up Your Environment](https://reactnative.dev/docs/set-up-your-environment) guide before proceeding.

## Step 1: Start Metro

First, you will need to run **Metro**, the JavaScript build tool for React Native.

To start the Metro dev server, run the following command from the root of your React Native project:

```sh
# Using npm
npm start

# OR using Yarn
yarn start
```

## Step 2: Build and run your app

With Metro running, open a new terminal window/pane from the root of your React Native project, and use one of the following commands to build and run your Android or iOS app:

### Android

```sh
# Using npm
npm run android

# OR using Yarn
yarn android
```

### iOS

For iOS, remember to install CocoaPods dependencies (this only needs to be run on first clone or after updating native deps).

The first time you create a new project, run the Ruby bundler to install CocoaPods itself:

```sh
bundle install
```

Then, and every time you update your native dependencies, run:

```sh
bundle exec pod install
```

For more information, please visit [CocoaPods Getting Started guide](https://guides.cocoapods.org/using/getting-started.html).

```sh
# Using npm
npm run ios

# OR using Yarn
yarn ios
```

If everything is set up correctly, you should see your new app running in the Android Emulator, iOS Simulator, or your connected device.

This is one way to run your app — you can also build it directly from Android Studio or Xcode.

## Step 3: Modify your app

Now that you have successfully run the app, let's make changes!

Open `App.tsx` in your text editor of choice and make some changes. When you save, your app will automatically update and reflect these changes — this is powered by [Fast Refresh](https://reactnative.dev/docs/fast-refresh).

When you want to forcefully reload, for example to reset the state of your app, you can perform a full reload:

- **Android**: Press the <kbd>R</kbd> key twice or select **"Reload"** from the **Dev Menu**, accessed via <kbd>Ctrl</kbd> + <kbd>M</kbd> (Windows/Linux) or <kbd>Cmd ⌘</kbd> + <kbd>M</kbd> (macOS).
- **iOS**: Press <kbd>R</kbd> in iOS Simulator.

## Congratulations! :tada:

You've successfully run and modified your React Native App. :partying_face:

### Now what?

- If you want to add this new React Native code to an existing application, check out the [Integration guide](https://reactnative.dev/docs/integration-with-existing-apps).
- If you're curious to learn more about React Native, check out the [docs](https://reactnative.dev/docs/getting-started).

# Troubleshooting

If you're having issues getting the above steps to work, see the [Troubleshooting](https://reactnative.dev/docs/troubleshooting) page.

# Learn More

To learn more about React Native, take a look at the following resources:

- [React Native Website](https://reactnative.dev) - learn more about React Native.
- [Getting Started](https://reactnative.dev/docs/environment-setup) - an **overview** of React Native and how setup your environment.
- [Learn the Basics](https://reactnative.dev/docs/getting-started) - a **guided tour** of the React Native **basics**.
- [Blog](https://reactnative.dev/blog) - read the latest official React Native **Blog** posts.
- [`@facebook/react-native`](https://github.com/facebook/react-native) - the Open Source; GitHub **repository** for React Native.

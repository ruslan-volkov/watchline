# How Expo SDK 58 localises native strings (2026-12-14)

Research for [#286](https://github.com/ruslan-volkov/watchline/issues/286), part of the map [#281](https://github.com/ruslan-volkov/watchline/issues/281) "Every text a person sees goes through i18n, in French and English". Versions installed: `expo` 58.1.1, `@expo/config-plugins` 58.0.14, `expo-image-picker` 58.0.10, `expo-localization` 58.0.5, `expo-notifications` 58.1.11.

Each fact is marked:

- **[docs]**: from first-party docs.
- **[source]**: read in the installed package source under `node_modules`.
- **[repo]**: read in this repo, or in the local prebuilt `apps/mobile/ios` (gitignored, CNG output).
- **[inferred]**: reasoned from the above, not observed on a device.

## Answer

**Native permission prompts (iOS only).** Add the app config `locales` key with one JSON file per Language (`en`, `fr`). Each file holds an `ios` object with the usage-description keys. At prebuild, Expo writes `<lang>.lproj/InfoPlist.strings` into the iOS project. This works alongside expo-image-picker's `photosPermission`: the plugin writes the fallback value into `Info.plist`, and `InfoPlist.strings` overrides it per language. iOS picks the strings from the **device language** (or the per-app language in iOS Settings), never from the in-app Language, and no public API changes that from JS. Android has nothing to translate here: its permission dialogs are system text that an app cannot customise, and neither prompt has an Android counterpart with app-supplied text.

**Android notification channel name.** It is a runtime string, so it can follow the in-app Language. Call `Notifications.setNotificationChannelAsync('default', { name: t(...) })` again with the same id whenever the Language is known or changes. Android updates the name of an existing channel in place, and Android's own reference says that is exactly when a name should change. The current call site does not do this on a Language change: `usePushRegistration` stops retrying once it is `registered`.

## 1. The `locales` app config key

| Fact | Kind | Source |
| --- | --- | --- |
| `locales`: "Provide per-locale values for System Dialog prompts such as Permissions Boxes, and create Localizable.strings file to localize (for example) push notifications. Platform-specific locale strings should be nested under `ios` and `android` keys." | docs | [app config, SDK 58: `locales`](https://docs.expo.dev/versions/v58.0.0/config/app/#locales) |
| The guide sets `ios.infoPlist.CFBundleAllowMixedLocalizations: true` and maps each language code (2 letters, optionally with a region such as `en-US`) to a JSON file. In each file, `ios` holds `CFBundleDisplayName`, usage descriptions and an optional `Localizable.strings` object, and `android` holds `app_name` and other string resources | docs | [Expo Localization guide: Translating app metadata](https://docs.expo.dev/guides/localization/#translating-app-metadata) |
| "Config plugins set default iOS usage descriptions in Info.plist. To translate a permission message, add the matching usage-description key to the `ios` object in each locale file", and prebuild writes them to `InfoPlist.strings` | docs | same guide |
| A `locales` value can be a path to a JSON file or the object itself, inline in the config. A file that fails to parse is skipped with a warning | source | `@expo/config-plugins/build/utils/locales.js`, `getLocales` |
| Top-level keys in a locale file go to both platforms. The `ios` keys go to iOS only and the `android` keys to Android only | source | `utils/locales.js`, `getResolvedLocalesAsync` |
| iOS: for each language, writes `ios/<Project>/Supporting/<lang>.lproj/InfoPlist.strings` as `"KEY" = "value";` lines, and adds it to the Xcode project as a resource. `Localizable.strings` goes the same way, if given | source | `@expo/config-plugins/build/ios/Locales.js`, `setLocalesAsync` / `writeStringsFile` |
| iOS: the plugin never deletes a `.lproj` it wrote before ("TODO: Should we delete all before running?"). With CNG that only matters for a local `ios/` folder that outlives a language: `npx expo prebuild --clean` clears it | source, inferred | same file |
| Android: for each language, writes `android/app/src/main/res/values-b+<lang>/strings.xml` with the merged top-level and `android` keys | source | `@expo/config-plugins/build/android/Locales.js` |
| Both `withLocales` mods are among the default prebuild plugins, so `locales` needs no plugin entry | source | `@expo/prebuild-config/build/plugins/withDefaultPlugins.js` lines 103 and 136 |
| Watchline uses CNG: `apps/mobile/ios` and `apps/mobile/android` are gitignored, so the files are regenerated on every build | repo | `.gitignore` lines 42 and 43 |

**What each Language needs.** One file per Language, for example `apps/mobile/locales/fr.json`:

```json
{
  "ios": {
    "NSLocalNetworkUsageDescription": "Watchline contacte ton NAS (Radarr, Sonarr) pour lancer des téléchargements.",
    "NSPhotoLibraryUsageDescription": "Watchline utilise tes photos pour choisir un avatar."
  }
}
```

and `en.json` with the English text. The config gets `"locales": { "en": "./locales/en.json", "fr": "./locales/fr.json" }`. [inferred from the docs and source above]

**Do not add `CFBundleDisplayName` or `app_name`.** `app.config.js` renames the Dev and Staging variants ("Watchline Dev", "Watchline Staging") through `name`. A localised `CFBundleDisplayName` or `app_name` would override that name on devices in that language and hide which variant is installed. The name is "Watchline" in both Languages anyway. [inferred, from `apps/mobile/app.config.js` and the guide's note that the display name follows the device language]

## 2. Which language iOS uses

| Fact | Kind | Source |
| --- | --- | --- |
| Apple: "Many strings in the information property list are human-readable strings displayed to the user, so you should localize the file. For example, localize `CFBundleDisplayName`, `CFBundleName`, and all of the `UsageDescription` keys" | docs | [Apple: Managing your app's information property list values](https://developer.apple.com/documentation/bundleresources/managing-your-app-s-information-property-list) |
| The bundle's resources are matched against the user's preferred languages through `Bundle`'s fallback logic, restricted to the localizations the main bundle has | docs | [Apple TN2418: Language identifiers in iOS, macOS, watchOS, tvOS](https://developer.apple.com/library/archive/technotes/tn2418/_index.html) |
| The generated iOS project has `developmentRegion = en` and `CFBundleDevelopmentRegion = $(DEVELOPMENT_LANGUAGE)`, so a device in a third language falls back to English | repo | `apps/mobile/ios/WatchlineDev.xcodeproj/project.pbxproj`, `Info.plist` |
| Per-app language: both platforms let a person pick a language for one app in system settings, if the app declares its locales with the `expo-localization` plugin's `supportedLocales`. On iOS this sets `CFBundleLocalizations`; on Android it writes `res/xml/locales_config.xml` and sets `android:localeConfig` | docs, source | [`expo-localization`, SDK 58: config plugin](https://docs.expo.dev/versions/v58.0.0/sdk/localization/); `expo-localization/plugin/build/withExpoLocalization.js` |
| `expo-localization` 58 only reads locales (`getLocales`, `useLocales`, `addLocaleListener`). It has no call that sets the app's language | source | `expo-localization/build/*.d.ts` |

**Consequence.** The iOS prompts follow the device (or iOS per-app) language, not `profiles.language`. A French-speaking User on an English iPhone sees the prompts in English. Short of a custom native module (Android's `LocaleManager.setApplicationLocales`; iOS has no public equivalent), that cannot change. The match with the map's pre-sign-in rule ("French or English, otherwise English") is exact: `en` and `fr` resources with `en` as development region. [inferred]

Adding `supportedLocales: ["en", "fr"]` to the `expo-localization` plugin would let a person align the two by hand in system settings. Whether the app's i18n should then read that per-app choice is a separate decision for the map. [inferred]

## 3. Android coverage

| Fact | Kind | Source |
| --- | --- | --- |
| "Your app *cannot* customize the dialog that appears when you call `launch()`" (and likewise `requestPermissions()`). The dialog "says what permission your app wants, but doesn't say why" | docs | [Android: Request runtime permissions](https://developer.android.com/training/permissions/requesting) |
| `expo-image-picker`'s plugin sets only iOS strings (`NSPhotoLibraryUsageDescription`, `NSCameraUsageDescription`, `NSMicrophoneUsageDescription`). On Android it only adds or blocks permissions and sets crop colours | source | `expo-image-picker/plugin/build/withImagePicker.js` |
| `NSLocalNetworkUsageDescription` and `NSAppTransportSecurity` sit under `ios.infoPlist`; the Android config has no counterpart text | repo | `apps/mobile/app.json` |

So `locales` does cover Android (it writes `strings.xml`), but Watchline has nothing to put there: the only native Android copy is the channel name, which is set at runtime (section 5). [inferred]

## 4. `locales` with expo-image-picker's config plugin

| Fact | Kind | Source |
| --- | --- | --- |
| The plugin writes into `Info.plist`: `infoPlist[key] = option \|\| existing \|\| default`; an option of `false` deletes the key | source | `@expo/config-plugins/build/ios/Permissions.js`, `applyPermissions` |
| `locales` writes a separate file, `InfoPlist.strings`; it never touches `Info.plist`. The two do not conflict: the `Info.plist` value is the fallback and the `.lproj` value wins for its language | source, docs | `ios/Locales.js`; Expo guide; Apple TN2418 |

**Recommendation.** Keep `photosPermission` (it is the fallback when no `.lproj` matches, which with `en` and `fr` present should not happen), and make it the English text so the fallback agrees with the development region. Put the French and English texts in the locale files. [inferred]

**Found while checking: three English placeholder prompts already ship.** The generated `Info.plist` holds:

- `NSCameraUsageDescription` = "Allow $(PRODUCT_NAME) to access your camera" (expo-image-picker default, since `cameraPermission` is unset);
- `NSMicrophoneUsageDescription` = "Allow $(PRODUCT_NAME) to access your microphone" (same plugin);
- `NSFaceIDUsageDescription` = "Allow $(PRODUCT_NAME) to access your Face ID biometric data." (expo-secure-store default).

The app only calls `requestMediaLibraryPermissionsAsync` and `launchImageLibraryAsync` (`src/features/profile/avatar.ts`) and never `requireAuthentication`, so none of these prompts can appear today. Setting `cameraPermission: false` and `microphonePermission: false` on expo-image-picker removes the first two (and blocks `CAMERA` and `RECORD_AUDIO` on Android; `RECORD_AUDIO` is already in `blockedPermissions`). expo-secure-store's `faceIDPermission` accepts `false` the same way, through the same `createPermissionsPlugin`. Otherwise each one needs an entry in both locale files too. [repo, source]

## 5. The Android notification channel name

| Fact | Kind | Source |
| --- | --- | --- |
| `setNotificationChannelAsync` "Assigns the channel configuration to a channel of a specified name (creating it if need be)". "After a channel has been created, you can modify only its name and description." | docs | [`expo-notifications`, SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/notifications/) |
| `createNotificationChannel` "can also be used to restore a deleted channel and to update an existing channel's name, description, group, and/or importance. The name and description should only be changed if the locale changes or in response to the user renaming this channel. For example, if a user has a channel named 'Messages' and the user changes their locale, this channel's name should be updated with the translation of 'Messages' in the new locale." | docs | [Android: `NotificationManager.createNotificationChannel`](https://developer.android.com/reference/android/app/NotificationManager#createNotificationChannel(android.app.NotificationChannel)) |
| "The importance of an existing channel will only be changed if the new importance is lower than the current value and the user has not altered any settings on this channel." Recreating a channel with its original values is a no-op | docs | same; [Android: Create and manage notification channels](https://developer.android.com/develop/ui/views/notifications/channels) |
| Deleting a channel is visible: "The notification settings screen displays the number of deleted channels, as a spam prevention mechanism" | docs | same channels guide |
| `registerPush.ts` creates channel `'default'` named `'Digest quotidien'`, with `AndroidImportance.DEFAULT`, inside `prepareChannel`, which `attemptPushRegistration` runs only after permission is granted | repo | `apps/mobile/src/features/notifications/registerPush.ts`; `packages/domain/src/notifications/attempt.ts` |
| `usePushRegistration` retries on each return to the foreground, but stops once the result is `registered` | repo | `apps/mobile/src/features/notifications/usePushRegistration.ts` |

**So:**

- **It can follow the in-app Language.** The name is a plain string passed at runtime. Android's resources and locale play no part. [docs]
- **How to update it.** Call `setNotificationChannelAsync('default', { name, importance: DEFAULT })` again with the same id and the translated name. Keep the id `'default'`, and do not delete and recreate the channel: there is no need, and every deletion is counted on the app's notification settings screen. Passing the same importance is harmless. [docs, inferred]
- **When.** Today the name is set only during registration, so a Language switch in the Profile screen, or the profile loading in a Language other than the one used at registration, would leave the old name until the next registration. Registration never reruns once it has succeeded. The spec needs a separate call (for example an effect on Android keyed on the current Language, run once a channel exists or permission is granted), not only the one in `prepareChannel`. [repo, inferred]
- **Before sign-in.** The channel is created only after sign-in and permission, so the device-language rule never applies to it in practice; the first name is already in `profiles.language`, if the profile has loaded by then. [repo, inferred]

## Not verified

- No device or simulator test: the `InfoPlist.strings` output and the channel rename are read from source and docs, not observed.
- Whether `$(PRODUCT_NAME)` is substituted inside `InfoPlist.strings` was not checked; the proposed texts do not use it.

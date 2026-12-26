# iOS permission prompts follow the device's language, not the User's Language

The phone's iOS permission prompts (the photo library and the local network) are written in French and English, in `apps/mobile/locales/`, which `app.config.js` lists under `locales`. Prebuild turns them into one `InfoPlist.strings` per language. iOS picks one by the device's language, or by the app's language in iOS Settings, never by the **User**'s **Language**: no public iOS API lets an app choose, and a custom native module was rejected for two prompts. So a French-speaking User on an English iPhone reads these prompts in English. `Info.plist` keeps the English text as the fallback, matching the project's English development region.

The locale files hold no display name (`CFBundleDisplayName`, `CFBundleName`, `app_name`). A localised name would replace the Dev and Staging names `app.config.js` gives those builds on every device in that language, and hide which build is installed. The name is "Ostensibly" in both Languages anyway (ADR 0037).

The camera, microphone and Face ID prompts are turned off rather than translated: the app never asks for any of them, and a prompt that is declared would need copy in both files.

The Android notification channel's name is the one native string that can follow the User's Language, because the app sets it at runtime. It is set again under the same id whenever the Language is known or changes, apart from push registration, which stops once it has succeeded. The channel is never deleted to rename it: Android counts deleted channels on the app's notification settings screen.

Research: `docs/research/expo-native-string-localisation.md` on the branch `research/expo-native-string-localisation` (#286).

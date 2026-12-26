# The app is called Ostensibly, and its identifiers stay `watchline`

A person sees one name, **Ostensibly**: under the icon, in every text, in iOS's prompts and in the logo. It is the same in French and in English. The development and staging builds are Ostensibly Dev and Ostensibly Staging.

The app was called Watchline first, and every internal identifier keeps that name:

- the bundle ids and Android packages (`com.rvolkov.watchline`), the URL schemes (`watchline://`) and the EAS slug
- the keys the app stores data under on the device (`watchline-…`)
- the `@watchline/*` packages, the repo, and the project and job names in outside services

Renaming them would change nothing a person sees, and it would break installed apps. A new bundle id is a new app to the phone and to the stores: it can't update the installed one, read its session or its **NAS** keys, or use its store record. A new URL scheme breaks the links in emails already sent. A new storage key loses the settings saved under the old one. EAS and the development client's link use the slug.

So `watchline` in the code is not a rename left unfinished. A new text a person reads says Ostensibly, and a test fails when a mobile message says the old name.

One generated name does follow the visible one: prebuild names the Xcode project after the display name, so the end-to-end build script reads `ios/OstensiblyDev.xcworkspace`.

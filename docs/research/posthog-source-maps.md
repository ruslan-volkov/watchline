# How do EAS and Vercel builds upload source maps to PostHog?

Research for issue #327 (map #265). Findings dated **2026-12-18**: the vendor pages and the `posthog-react-native` changelog were read that day.

What the repo has today:

- `apps/mobile`: `expo ~58.1.1`, Hermes, `posthog-react-native ^4.85.0`, which the lockfile resolves to **4.85.0**. There's no `metro.config.js`, no `posthog-react-native/expo` plugin in `app.json`, no `expo-updates`, and no `.eas/workflows`. `eas.json` has `preview` and `production` profiles mapped to the EAS environments of the same names, with `appVersionSource: remote`.
- `apps/web`: Vite 8, deployed by `.github/workflows/deploy-web.yml`. That workflow runs `vercel pull` and `vercel build` **on GitHub Actions**, then `vercel deploy --prebuilt`. Vercel's own builders never run the build.

## Short answer

- **Mobile (EAS Build).** Add PostHog's Metro wrapper and Expo config plugin. The native build then uploads the Hermes source maps itself, inside the Xcode and Gradle bundle phases on the EAS worker. Nothing goes in `eas.json` and no hook is needed. The worker needs a PostHog personal API key with `error_tracking:write`, the project ID and the EU host, stored as EAS environment variables with **secret** visibility in `preview` and `production`. EAS can't use PostHog's OIDC login.
- **Web (Vercel).** The build runs on GitHub Actions, so the upload goes there: after `vercel build` and before `vercel deploy --prebuilt`. Either run `PostHog/upload-source-maps@v3` with GitHub OIDC, which stores no PostHog secret, or use `@posthog/rollup-plugin` in `vite.config.ts` with the key as a GitHub environment secret. The deployed files must be the injected ones, and the `.map` files must not be deployed.
- **Release.** Matching works through a chunk ID that is injected into the bundle and derived from its content. A release name and version are optional metadata. The RN build scripts fill them in from the bundle ID or package and the app version.
- **Cost.** Nothing on PostHog's pricing page charges for symbol sets. Only exceptions are billed, with 100k a month free. PostHog documents no size or retention limit for symbol sets. **Unconfirmed**: both limits are undocumented.
- **OTA (EAS Update).** Yes, each update needs its own upload, `hog error-tracking upload dist --kind hermes` after `eas update`. The app doesn't use EAS Update today, so this is moot for now.

## 1. PostHog's supported upload path

### The CLI was renamed: `posthog-cli` became `hog`

`hog` is "the successor to posthog-cli" (`@posthog/cli`). It reads only the `HOG_*` variables:

| posthog-cli                                    | hog                    |
| ---------------------------------------------- | ---------------------- |
| `POSTHOG_CLI_API_KEY`, `POSTHOG_CLI_TOKEN`     | `HOG_PERSONAL_API_KEY` |
| `POSTHOG_CLI_PROJECT_ID`, `POSTHOG_CLI_ENV_ID` | `HOG_PROJECT_ID`       |
| `POSTHOG_CLI_HOST`                             | `HOG_HOST`             |

The commands change too: `hermes clone` becomes `error-tracking clone`, `hermes upload` becomes `error-tracking upload`, and `sourcemap inject` becomes `error-tracking inject`. Source: https://posthog.com/docs/cli/migrating

Generic commands: `hog error-tracking inject <dir>`, `hog error-tracking upload <dir> [--release-name … --release-version …]`, and `hog error-tracking process <dir>` for inject plus upload. `--delete-after` removes the maps after upload. Auth works three ways:

- `hog auth login` on a laptop.
- OIDC through `hog ci setup --scope error_tracking:write` on GitHub Actions, GitLab.com and Depot CI. An org admin approves the request, and the job needs `id-token: write`.
- `HOG_HOST`, `HOG_PROJECT_ID` and `HOG_PERSONAL_API_KEY` in any other CI. The key needs the **`error_tracking:write`** scope, and `HOG_HOST` defaults to US, so set `https://eu.posthog.com`.

Source: https://posthog.com/docs/error-tracking/upload-source-maps/cli

### How a report is matched to its map

Inject writes a `//# chunkId=…` comment and metadata into the bundle, and PostHog uses that ID to find the map. "The chunk ID is derived from the bundle's content hash, so identical code produces identical IDs". Uploading the same bundle again is skipped as already present. You must ship the _injected_ files. Sources: https://posthog.com/docs/error-tracking/upload-source-maps/cli and https://posthog.com/docs/error-tracking/troubleshooting

A release isn't needed for matching. The CLI detects the release name and version from git and CI, or takes them as flags. For React Native, the build scripts in `posthog-react-native` use the default release mode `event`. That mode uploads the maps "release-independent", and each exception resolves its release from the `$app_namespace`, `$app_version` and `$app_build` the SDK already sends. Gradle passes `--release-name <applicationId> --release-version <versionName> --build <versionCode>`, and Xcode passes `PRODUCT_BUNDLE_IDENTIFIER` and the Info.plist version. The Xcode script reads Info.plist because "Expo EAS remote versioning does not update Xcode's defaults". Source: `node_modules/posthog-react-native/tooling/posthog.gradle` and `tooling/posthog-xcode.sh`, version 4.85.0.

### React Native / Expo

Source: https://posthog.com/docs/error-tracking/upload-source-maps/react-native. The page needs Expo 50 or later.

1. `metro.config.js`: `const { getPostHogExpoConfig } = require('posthog-react-native/metro'); module.exports = getPostHogExpoConfig(__dirname)`. This replaces `getDefaultConfig`.
2. `app.json` plugins: `"posthog-react-native/expo"`. Its options are `disableSandboxing` (iOS, default `true`), `skipOnConflict`, and `dotenvFile`.
3. "Native builds: Gradle (Android) and Xcode (iOS) upload source maps automatically during the build."
4. Optional native crash symbols: `["posthog-react-native/expo", { "uploadNativeSymbols": true }]`. This needs `posthog-react-native` 4.90.0 or later and `@posthog/react-native-plugin` 3.0 or later. Use it only if `nativeCrashes` is turned on.

**Version caveat for this repo.** 4.85.0 already exports `./metro` and `./expo`, but its build scripts call **`posthog-cli`** with the `POSTHOG_CLI_*` variables. The Xcode script stops with `error: posthog-cli not found` if the CLI isn't installed. Two later changelog entries matter:

- **4.85.2** fixed `posthog-xcode.sh` "when `SOURCEMAP_FILE` is preset elsewhere (e.g. EAS builds), so the composed source map is found". 4.85.0 is therefore likely to upload the wrong map, or none, on EAS iOS.
- **4.90.0** made the scripts "use hog … when it is installed, and keep using posthog-cli otherwise, with a warning that posthog-cli is deprecated".

So bump to the latest 4.x, which is 4.90.1 and still inside `^4.85.0`, and install `hog`. 5.0.0 has breaking API changes and is a separate decision. Source: https://github.com/PostHog/posthog-js/blob/main/packages/react-native/CHANGELOG.md

### Web (Vite)

Source: https://posthog.com/docs/error-tracking/upload-source-maps/vite. Install `@posthog/rollup-plugin` and add `posthog({ personalApiKey, projectId, host, sourcemaps: { releaseName, releaseVersion, deleteAfterUpload: true, failOnError: true } })` to the Vite plugins.

- The key needs "at least `write` access on error tracking".
- The EU host is `https://eu.i.posthog.com`.
- `deleteAfterUpload` defaults to `true`, so the `.map` files are not deployed.
- The plugin turns on source map generation itself.

Another route: `PostHog/upload-source-maps@v3` takes `directory`, `hog-version`, `host`, `release-name` (default: the repo name) and `release-version` (default: the commit SHA). It injects and uploads but doesn't build. It logs in through GitHub OIDC, so "no PostHog API key is stored in GitHub". Its page doesn't say whether it deletes the maps. **Unconfirmed**. Source: https://posthog.com/docs/error-tracking/upload-source-maps/github-actions

## 2. Where the step fits

### EAS Build

The step lives **inside the native build**. The config plugin adds it to the Xcode "Bundle React Native code and images" phase and to the Gradle bundle task. These run on the EAS worker during `eas build`, so it needs no `eas.json` key, no `eas-build-on-success` hook and no workflow step. EAS's build hooks (`eas-build-post-install`, `eas-build-on-success`, `eas-build-on-complete`) are still useful to install `hog` on the worker, for example `npm install -g hog` in `eas-build-post-install`. Hooks: https://docs.expo.dev/build-reference/npm-hooks/

PostHog: "EAS isn't a supported CI provider for `hog ci setup`. Set `HOG_PERSONAL_API_KEY` and `HOG_PROJECT_ID` (and `HOG_HOST` for EU), or use `dotenvFile`." Source: https://posthog.com/docs/error-tracking/upload-source-maps/react-native

**Unconfirmed**: whether 4.90.x finds `hog` when it's only a local devDependency. The 4.85.0 script looks in `~/.posthog/`, then the global npm bin, then `$(npm root)/.bin`, then `PATH`. A global install in the hook avoids the question.

### Vercel

Vercel's builders don't build this app. `vercel build` runs in `deploy-web.yml` on GitHub Actions in all three jobs (preview, staging, production), so the upload is a GitHub Actions concern:

- **Plugin route:** set `POSTHOG_API_KEY`, `POSTHOG_PROJECT_ID` and `POSTHOG_HOST` in the job env. `vite build` runs inside `vercel build` and uploads as it builds.
- **Action route:** add a step after `Build` and before `Deploy`. It runs `PostHog/upload-source-maps@v3` on `apps/web/.vercel/output/static`, or wherever `vercel build` writes the static output, and needs `id-token: write` in `permissions`. Vite must emit maps (`build.sourcemap`), and the `.map` files must be removed before `vercel deploy --prebuilt`.

If the build ever moves to Vercel's own Git integration, the same three variables would be Vercel project env vars of type **Secret**. Secret values are write-only, and Vercel redacts them in build logs when they are 32 or more characters. Source: https://vercel.com/docs/environment-variables/sensitive-environment-variables. `vercel build` uses whatever env `vercel pull` cached in `.vercel/.env.<target>.local`. Source: https://vercel.com/docs/cli/pull

Not checked: the web app's CSP (`apps/web/vercel.json`) allows no PostHog host in `connect-src`. Web exceptions can't be sent until that changes, whatever happens with the maps.

## 3. Free plan, size and retention

- Error tracking pricing: "The first 100,000 exceptions each month are free". "The total number of exceptions stored in PostHog does not contribute to your bill." Source: https://posthog.com/docs/error-tracking/pricing
- None of the pricing, source map, CLI or troubleshooting pages mentions a charge, a size cap or a retention period for symbol sets. **Unconfirmed**, but nothing suggests that uploading is billed.
- Staging and production share one project, so their symbol sets sit side by side. Content-hashed chunk IDs keep them apart (the bundles differ because their env values differ), and an identical bundle is uploaded only once.

## 4. Over-the-air updates

These need their own upload. "Automatic upload doesn't run for OTA updates. Upload manually after `eas update` or `npx expo export --dump-sourcemap`: `hog error-tracking upload dist --kind hermes`". `dist` is the folder `eas update` writes. Source: https://posthog.com/docs/error-tracking/upload-source-maps/react-native

Expo's CLI reference shows `eas update --input-dir` (default `dist`) and a separate `--upload-source-maps` flag. That flag uploads to **EAS**, not to PostHog. Source: https://docs.expo.dev/eas/cli/ (the `eas update` section)

Watch the secret: from SDK 55, `eas update` requires `--environment` and reads only server-side EAS variables. "The secret variables will not be available during the update process as they are not readable outside of Expo servers." `eas env:exec` passes only non-secret variables too. So an OTA upload run from a laptop or CI needs the PostHog key from that machine or CI's own secrets, not from a secret-visibility EAS variable. Source: https://docs.expo.dev/eas/environment-variables/usage/

Watchline has no `expo-updates` today, so this only matters if EAS Update is adopted.

## 5. Which secret goes where

| Where                           | What                                                                                                                                                                                               | Visibility                                                                                                                                              |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| EAS env `preview`, `production` | `HOG_PERSONAL_API_KEY` (personal API key, `error_tracking:write` only); `HOG_PROJECT_ID`; `HOG_HOST=https://eu.posthog.com`. With 4.85.x and `posthog-cli`, use the `POSTHOG_CLI_*` names instead. | Key: **secret** ("not readable outside of the Expo servers"). The other two can be plain text. Source: https://docs.expo.dev/eas/environment-variables/ |
| EAS env `development`           | nothing                                                                                                                                                                                            | Development builds don't report errors (#268), so they need no upload.                                                                                  |
| GitHub Actions (web)            | Action route: **no secret**. Run `hog ci setup` once, approve it in PostHog, then add `id-token: write`. Plugin route: the same key as an environment secret in `staging` and `production`.        | GitHub environment secrets, as `VERCEL_TOKEN` is now                                                                                                    |
| Vercel project env              | nothing while builds run on Actions                                                                                                                                                                | Type Secret if that changes                                                                                                                             |
| GitHub Actions or laptop (OTA)  | the key, only if EAS Update is adopted                                                                                                                                                             | Not an EAS secret, which `eas update` can't read                                                                                                        |

Scoping the personal API key to `error_tracking:write` and to this one project is good practice. **Unconfirmed**: that PostHog's key UI allows a single-project restriction. The docs read here name only the scope.

## Unconfirmed or not checked

- Whether PostHog limits or charges for symbol set size, count or retention. No PostHog page states this.
- Whether `PostHog/upload-source-maps@v3` deletes `.map` files after upload.
- Whether `posthog-react-native` 4.90.x finds a locally installed `hog` on an EAS worker.
- Whether 4.85.0 really fails on EAS iOS. This is inferred from the 4.85.2 fix note and wasn't tested.
- Whether a GitHub OIDC approval (`hog ci setup`) works on the free plan's single project. It's documented as needing an org admin's approval, with no plan restriction stated.

# Where Effect v4 stands today (2026-12-12)

Research for [#253](https://github.com/ruslan-volkov/watchline/issues/253), part of the map [#252](https://github.com/ruslan-volkov/watchline/issues/252) "Should Watchline adopt Effect?".

## Answer

Effect v4 is stable and ready to target. `effect@4.2.1` is npm `latest`. 4.0.0 shipped on 2026-10-01, and the 4.0 line has long-term support until at least September 2029. Every module the map is considering is tagged `@stability stable`: Effect, Brand, Data, Match, Option, Result and most of Schema. It runs unchanged on Supabase's Edge runtime and under Vite 8. Hermes compiles it with no errors. It needs no polyfills on any of the three targets.

Two things about v4 change the plan:

- **`Either` no longer exists. Its replacement is `Result`.**
- **On React Native, bundle cost depends on how you import, not on the library.** Expo 58's Metro does not tree-shake unless you opt in. Without tree-shaking, a module costs its whole import graph, not just the functions you call. `Brand` alone brings in Schema's AST, about 89 kB gzipped.

Measured sizes, minified and gzipped, after tree-shaking with Rolldown 1.4 (the bundler Vite 8.4 uses):

| Typical use                                                            | Size    |
| ---------------------------------------------------------------------- | ------- |
| `Option` only                                                          | ~4 kB   |
| Brand + Data + Match + Option + Result                                 | ~6.6 kB |
| Core `Effect` (`runPromise(succeed)`)                                  | ~8.4 kB |
| Core with `tryPromise`, retry, timeout, `catchTag` and a `TaggedError` | ~16 kB  |
| `Schema` struct decode                                                 | ~29 kB  |

## 1. Release and API stability

| Fact                                                                                                                                                                                                                     | Source                                                                                                              |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| npm dist-tags: `latest` 4.2.1 (2026-12-06), `prev` 3.22.6 (2026-12-02, so v3 still gets releases), `rc` 4.0.0-rc.118, `beta` 4.0.0-beta.107                                                                              | `npm view effect dist-tags time`                                                                                    |
| Timeline: 4.0.0-beta.0 on 2026-02-18, rc.108 on 2026-08-12, **4.0.0 on 2026-10-01**, 4.1.0 on 2026-10-29, 4.2.0 on 2026-12-02                                                                                            | `npm view effect time`                                                                                              |
| "Rebuilt from the ground up, with a dependency-free core and long-term support." LTS: "Bug fixes until September 2029, or one year after 5.0 ships, whichever is later"; security fixes until two years after 5.0        | [Effect 4.0 release post](https://effect.website/blog/releases/effect/40)                                           |
| Stability tags: `@stability stable`, or no tag, follows strict semver. `unstable` may break in minor releases. `experimental` may break in patch releases. APIs that expose a third-party dependency are marked unstable | [MIGRATION.md](https://github.com/Effect-TS/effect/blob/main/MIGRATION.md)                                          |
| The `effect-smol` repo (v4 development) was merged into `Effect-TS/effect` (July 2026). That repo's `main` branch is now v4, and the npm package's `repository` field points to `packages/effect`                        | [This Week in Effect #127](https://effect.website/blog/this-week-in-effect/127), `npm view effect@4.2.1 repository` |
| Many former `@effect/*` packages (platform, rpc, cluster, …) are now inside `effect`. All ecosystem packages share one version number                                                                                    | [MIGRATION.md](https://github.com/Effect-TS/effect/blob/main/MIGRATION.md)                                          |
| Minor releases do break unstable APIs. 4.2 changed OpenTelemetry, Cookies, HTTP router, `FileSystem.glob` and YAML. None of the modules this map is considering were affected                                            | [Effect 4.2 release post](https://effect.website/blog/releases/effect/42)                                           |
| Requires **TypeScript 5.9 or newer** with `strict: true`. "TypeScript 7 is recommended"                                                                                                                                  | `effect@4.2.1` README (lines 17 to 24)                                                                              |

Stability tags counted in `effect@4.2.1/src`:

| Module | stable | unstable | experimental |
| ------ | ------ | -------- | ------------ |
| Effect | 525    | 4        | 3            |
| Schema | 472    | 194      | 48           |
| Brand  | 10     | 0        | 0            |
| Data   | 10     | 0        | 0            |
| Match  | 53     | 2        | 0            |
| Option | 134    | 0        | 0            |
| Result | 93     | 0        | 0            |

`SchemaJITCompiler` and `SchemaAOTCompiler` are tagged `unstable`, but both are opt-in.

**`Either` is gone in v4.** There is no `Either` module in `effect@4.2.1/dist`. `Result` (`Result.succeed`, `Result.try`, `Result.map`, `Result.getOrElse`, …) takes its place. Other renames that showed up while measuring:

- `Option.fromNullable` is now `Option.fromNullishOr`.
- `Schedule.compose` no longer exists. `Effect.retry` takes `{ schedule, times, while, until }` options.
- `Context.Tag` is now `Context.Service`.

Tutorials and agent training data written for v3 will therefore produce code that does not compile. Watchline already typechecks with TS 7.0.2 (`typescript7` at the repo root), and TS 7.0.2 caught all of these.

**Repo fit:** `apps/mobile` declares `typescript ~6.0.3`, and the root typecheck runs TS 7.0.2. Both meet the 5.9 minimum.

## 2. Bundle size

Effect's own figure: a minimal program is **7.1 kB** minified and gzipped, against 35.6 kB in 3.x ([4.0 release post](https://effect.website/blog/releases/effect/40); [MIGRATION.md](https://github.com/Effect-TS/effect/blob/main/MIGRATION.md)). Effect publishes no per-module numbers, so I measured them.

**Method:**

- Throwaway project in `/tmp`, with `effect@4.2.1`, esbuild 0.28.2, rolldown 1.4.0 (the range `vite@8.4.2` depends on: `~1.4.0`) and hermesc 260318099.0.5 (the repo's own `hermes-compiler`).
- Builds were ESM, `--platform neutral`, minified. Each program typechecks under TS 7.0.2 and was executed in Node 24 to confirm it does what it claims.
- gz is `gzip -9`.
- "No tree-shaking" is `esbuild --tree-shaking=false`. It stands in for a default Expo 58 native build, which keeps every module reachable from an import (see §3).

Sizes in bytes:

| Program                                                                                                           | Rolldown 1.4 (Vite 8) min / gz | esbuild, barrel import min / gz | esbuild, deep import min / gz | No tree-shaking, deep import min / gz | Hermes bytecode, no tree-shaking |
| ----------------------------------------------------------------------------------------------------------------- | ------------------------------ | ------------------------------- | ----------------------------- | ------------------------------------- | -------------------------------- |
| `Effect.runPromise(Effect.succeed(1))`                                                                            | 23,256 / **8,474**             | 182,680 / 63,918                | 30,474 / 11,190               | 181,369 / 64,117                      | 384,924                          |
| Typical core: `Data.TaggedError`, `tryPromise`, `retry({schedule: exponential, times: 3})`, `timeout`, `catchTag` | 46,525 / **15,984**            | 203,741 / 71,587                | 47,239 / 17,018               | 181,601 / 64,225                      | 388,200                          |
| `Option` only                                                                                                     | 10,167 / **4,008**             | –                               | 15,347 / 5,951                | 28,104 / 9,859                        | 49,972                           |
| Pure modules: Brand + Data + Match + Option + Result                                                              | 17,812 / **6,568**             | 153,291 / 53,052                | 18,655 / 7,084                | 258,425 / 90,591                      | 556,756                          |
| `Schema.Struct` (string, literals, optional, nullable number with range check, array) + `decodeUnknownSync`       | 86,910 / **28,707**            | 360,992 / 120,173               | 84,698 / 29,552               | 510,225 / 171,402                     | 1,041,133                        |
| Schema + `decodeUnknownEffect` + `runPromise`                                                                     | 85,598 / **28,389**            | 398,388 / 134,228               | –                             | –                                     | –                                |
| `export * from "effect"` (the whole root barrel)                                                                  | 965,794 / 292,748              | 929,238 / 303,376               | –                             | 1,009,080 / 328,456                   | 3,559,843                        |

How much each pure module brings in by itself when nothing is tree-shaken (`import * as X from "effect/X"`), minified / gzipped:

| Module    | Size                   | Modules pulled in |
| --------- | ---------------------- | ----------------- |
| Data      | 20.9 kB / 7.7 kB       | 16                |
| Result    | 26.1 kB / 9.3 kB       | 21                |
| Option    | 29.2 kB / 10.3 kB      | 23                |
| Match     | 35.1 kB / 12.4 kB      | 26                |
| **Brand** | **253.7 kB / 88.8 kB** | **84**            |

`Brand` is the outlier because it imports `SchemaAST`, `SchemaIssue` and `Array` (`dist/Brand.js` lines 11 to 15).

What the numbers show:

- **Rolldown (Vite 8) tree-shakes the `effect` barrel well.** `import { Effect } from "effect"` and `import * as Effect from "effect/Effect"` give the same size. Rolldown's 8.4 kB is close to Effect's published 7.1 kB.
- **esbuild does not tree-shake the barrel well.** Through the barrel it produces 64 kB, against 11 kB with deep imports. This matters only if a tool in the chain uses esbuild. Vite 8 production builds use Rolldown.
- **Without tree-shaking, deep imports are what keeps the size down.** Through the barrel every program costs about 280 kB gzipped and 3.5 MB of Hermes bytecode. With deep imports, core is 64 kB gzipped and Schema 171 kB gzipped.

## 3. Runtimes

### Hermes, React Native 0.88.1, Expo 58.1

**Verdict:** No blocker and no polyfill. Import each module by its own path (`effect/Option`, not `effect`), and keep `Brand` out of the mobile bundle unless Schema is already there.

**What I checked:**

- **Compiles under Hermes.** hermesc 260318099.0.5, the repo's own `hermes-compiler`, compiled every bundle with no errors, including the whole root barrel at `--target=esnext`. That means no syntax transpiling is needed, though Metro's Babel transpiles anyway.
- **Not run on a device.** I could not execute the code on a Hermes VM, because the repo has `hermesc` but no `hermes` runner. The evidence that it works at runtime comes from the Effect tracker below.
- **Every engine-specific global is checked before use** (`effect@4.2.1/src`):
  - The scheduler picks `setImmediate`, then `scheduler.postTask`, then `MessageChannel` (only if `onmessage` exists on the global object), then `setTimeout`, and falls back to microtasks (`src/Scheduler.ts` lines 144 to 191).
  - The clock tries `process.hrtime.bigint`, then `performance.now`, then `Date.now`. It needs `BigInt`, which Hermes has (`src/internal/effect.ts` lines 6543 to 6563).
  - `process` is read through `globalThis`, so it does not throw when absent (`src/internal/effect.ts` line 6938).
  - `AbortController` is used only by `Effect.tryPromise`/`callback` with a signal. React Native provides it.
- **Not in the bundles for the modules in scope:** no `new Function`, no `eval`, no `WeakRef`/`FinalizationRegistry`, no `structuredClone`, no `Intl.Segmenter`, and no `import.meta`.
- **`import.meta`:** the only use in the whole package is `ConfigProvider` (`...import.meta?.env`, `dist/ConfigProvider.js` line 739). `babel-preset-expo` 58.0.28 rewrites `import.meta` by default (`transformImportMeta`, `@default true`, `build/index.d.ts`), so it is harmless even if that module is reached.
- **`Symbol.asyncDispose`** appears only in `ManagedRuntime` as a computed key, so it does not throw.
- **Schema's JIT compiler** builds functions at runtime, but only through a side-effect import, `effect/schema/SchemaJITCompiler/enable`. When that is blocked it falls back to the interpreter (`src/schema/SchemaJITCompiler/enable.ts`). Leave it off on Hermes.
- **Metro tree-shaking is off by default on SDK 58.** In the installed `@expo/cli`, `EXPO_UNSTABLE_TREE_SHAKING` defaults to `false` (`build/src/utils/env.js` line 214). Expo's guide calls tree-shaking "very experimental" ([Expo tree shaking guide](https://docs.expo.dev/guides/tree-shaking/)), and the repo sets no such flag. A native build therefore behaves like the "no tree-shaking" column in §2.
- **Packaging:** `effect` is ESM-only with an `exports` map (`"./*": "./dist/*.js"`), has no dependencies, and its `sideEffects` lists only the JIT enable file.

**Evidence from the Effect issue tracker:**

- [#8689](https://github.com/Effect-TS/effect/issues/8689): `DateTime` produced invalid dates on Hermes Android, because Hermes' Intl leaves out `fractionalSecond`. Fixed by [#8707](https://github.com/Effect-TS/effect/pull/8707) on 2026-10-03, so it is in 4.0.x and later. This is the only Hermes-specific core bug I found.
- [#6252](https://github.com/Effect-TS/effect/issues/6252) "Can't use Effect with React Native" (4.0.0-beta.70) was closed after the reporter fixed their own setup. A later commenter reports "Effect v4 family works well" on react-native-macos 0.87 with Hermes 250829098.0.15. The Babel plugins they posted serve their React Compiler and `import.meta` setup. Expo already handles `import.meta`.
- People run v4 on RN 0.88 with Expo in production. For example, [#9868](https://github.com/Effect-TS/effect/issues/9868) bumped `@effect/sql-sqlite-react-native` so it builds on RN 0.88, and [#11126](https://github.com/Effect-TS/effect/issues/11126) added an `expo-sqlite` driver.
- The new Effect UI (4.2) renders native views through Fabric. It is experimental and is a React replacement, so it is out of scope here ([Effect UI post](https://effect.website/blog/effect-ui)).

### Supabase Edge Functions (Deno)

**Verdict:** No blocker and no polyfill. `npm:effect@4.2.1` works the same way as the existing `npm:@supabase/supabase-js@2` imports.

- **Tested in the real Edge runtime.** I ran a probe function inside the local Supabase Edge runtime image, `public.ecr.aws/supabase/edge-runtime:v1.74.2`. It reports itself as `supabase-edge-runtime-1.74.2 (compatible with Deno v2.1.4)`, V8 11.6.189.12. The probe imported `npm:effect@4.2.1` and ran:
  - `Schema.decodeUnknownEffect`
  - a `Data.TaggedError` retried with `Schedule.spaced`
  - `Effect.sleep` and `Effect.timeout`
  - `Option`, `Result` and `Match`

  It returned the expected result. The same script also runs under Deno 2.9.8, and `deno check` passes.
- **Hosted runtime version.** The latest edge-runtime release is v1.81.0 (2026-12-04). It embeds Deno `2.1.4` (`supabase/edge-runtime` `deno/Cargo.toml`). `supabase/config.toml` sets `deno_version = 2`.
- **Supabase supports `npm:` specifiers.** Its docs recommend a `deno.json` per function ([Supabase docs: dependencies](https://supabase.com/docs/guides/functions/dependencies)). Today the repo's functions use inline `npm:` specifiers and have no `deno.json`. How to import Effect under ADR 0009 is a separate question on the map.
- **Effect supports Deno officially.** It ships `@effect/platform-deno` ([July 2026 recap](https://effect.website/blog/effect-v4beta-july-recap)), but plain `effect` is enough for Edge Functions.

### Vite 8 (apps/web)

**Verdict:** No blocker and no polyfill. Vite 8.4.2 bundles with Rolldown `~1.4.0` (`npm view vite@8.4.2 dependencies.rolldown`). Rolldown 1.4.0 bundles `effect@4.2.1` cleanly, tree-shakes the barrel, and the output runs (see §2). Effect needs nothing from Node, so no Node polyfills are needed.

## 4. Blockers and required polyfills

- **Polyfills: none,** on any of the three targets.
- **Blockers: none.**

Points the ADR should carry:

1. **`Either` is gone; use `Result`.** v3-era APIs (`Either`, `Option.fromNullable`, `Schedule.compose`, `Context.Tag`) do not compile. This affects how agents write Effect, which is another ticket on the map ([#252](https://github.com/ruslan-volkov/watchline/issues/252)).
2. **Mobile import style.** Use deep imports (`effect/Option`) in code that Metro bundles, or turn on Expo's experimental tree-shaking. Avoid `Brand` in mobile code unless Schema is already in the bundle. A lint rule could enforce the import style.
3. **ESM-only package.** Jest, which uses `babel-plugin-transform-modules-commonjs` in this repo, will need `effect` added to `transformIgnorePatterns` or an equivalent. That belongs to the map's Jest/Stryker question; I did not test it here.
4. **Unstable areas move in minor releases.** Keep to modules tagged `@stability stable`, and avoid Schema's unstable parts and the opt-in JIT/AOT compilers.

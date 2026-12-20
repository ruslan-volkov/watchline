# Where Valibot and Zod Mini stand today (2026-12-20)

Research for the ticket [Where Valibot and Zod Mini stand today](https://github.com/ruslan-volkov/watchline/issues/378), part of the map [Pick a schema library for untrusted JSON at the client's edges](https://github.com/ruslan-volkov/watchline/issues/276).

## Answer

Both libraries are stable, run with no polyfills on Hermes, Vite 8 and the Supabase Edge runtime, strip unknown keys by default, and report the path to every bad field. The difference that matters for Watchline is **size on mobile**: Expo 58's Metro does not tree-shake, and there Valibot costs about **18 kB gzipped** while Zod Mini costs about **98 kB gzipped**, because `zod/mini` re-exports all 64 of Zod's locales and its JSON Schema code. Under Vite 8 both are small: about **1.8 kB** (Valibot) and **6.1 kB** (Zod Mini).

| Library        | Version (npm `latest`)      | Vite 8 (Rolldown), gz | Expo 58 Metro, gz (library modules only) | Hermes bytecode added, Metro bundle |
| -------------- | --------------------------- | --------------------- | ---------------------------------------- | ----------------------------------- |
| Valibot        | 1.6.0 (2026-12-04)          | **1.8 kB**            | **18.1 kB** (1 module)                   | ~236 kB                             |
| Zod Mini       | 4.6.7 (`zod/mini`, 2026-10-12) | **6.1 kB**         | **97.8 kB** (92 modules, 45.4 kB of it locales) | ~649 kB                      |
| Zod (classic), for reference | 4.6.7         | 24.0 kB               | 101.3 kB                                 | ~689 kB                             |

Import style (named or namespace) makes no difference to either library, under any bundler (see §1).

## 1. Size

**Method.** A scratch project in `/tmp` with `valibot@1.6.0` and `zod@4.6.7`, nothing added to the repo. The schema is a realistic NAS reply: an array of objects with an integer `id` and `year`, a string, a literal union of four statuses (`picklist` / `z.enum`), a nullable string, an optional integer and an array of strings, decoded with `safeParse`. Both programs typecheck under TS 5.9 strict and decode correctly in Node 24.

- **Vite 8:** the repo's own Rolldown 1.4.0 (`vite@8.4.2` in the repo; the current `vite@8.4.4` uses `rolldown ~1.5.0`, which gave sizes within 60 bytes), ESM, minified. Each output was executed in Node to confirm it decodes.
- **Expo 58 Metro:** a real Metro build, not a simulation. The repo's own `metro@0.87.3`, `expo/metro-config` `getDefaultConfig` and `babel-preset-expo`, `platform: ios`, `dev: false`, `minify: true`. The library cost is the sum of the bundle lines whose source map points into `valibot/` or `zod/`, gzipped together (`gzip -9`). That excludes about 2 kB of `@babel/runtime` helpers both pull in, which any React Native app already ships.
- **Hermes bytecode:** the repo's `hermes-compiler` `hermesc -O -emit-binary` on the whole Metro bundle, minus an empty bundle (17,294 bytes). It includes those helpers.

Bytes, minified / gzipped:

| Program                                | Rolldown 1.4 (Vite 8) | esbuild, tree-shaken | Metro, library modules | Metro, whole bundle gz | Hermes bytecode (whole bundle) |
| -------------------------------------- | --------------------- | -------------------- | ---------------------- | ---------------------- | ------------------------------ |
| Empty entry                            | –                     | –                    | 0                      | 3,934                  | 17,294                         |
| Valibot, `import * as v`               | 5,567 / **1,769**     | 4,883 / 1,759        | 117,903 / **18,118**   | 23,980                 | 253,786                        |
| Valibot, named imports                 | 5,567 / 1,772         | 4,883 / 1,763        | 117,903 / 18,118       | 23,927                 | 253,439                        |
| Zod Mini, `import * as z`              | 18,707 / **6,124**    | 18,104 / 6,236       | 540,522 / **97,812**   | 103,438                | 666,389                        |
| Zod Mini, `import { z }`               | 18,707 / 6,127        | 427,547 / **85,019** | 540,522 / 97,812       | 103,384                | 666,138                        |
| Zod classic, `import * as z from "zod"` | 88,542 / 23,972      | 89,953 / 26,278      | 547,637 / 101,293      | 106,899                | 706,696                        |

What the numbers show:

- **Metro ships the whole library.** Tree-shaking is off by default in Expo 58 (`EXPO_UNSTABLE_TREE_SHAKING` defaults to `false`; measured for ADR 0032). Valibot is one file (`dist/index.mjs`), so Metro includes all of it. `zod/mini` resolves to `zod/mini/index.cjs` (Metro asserts the `require` condition), which pulls 92 modules: Zod core, the mini builders, JSON Schema generation, the `compile` code generator and `export * as locales` (`zod/v4/mini/external.js`), which alone is 64 modules and 45.4 kB gzipped.
- **No import style saves anything under Metro.** Valibot has a single entry (`exports` has only `"."`). Zod's `exports` map has no subpath below `zod/mini` (only `.`, `./mini`, `./v4/mini`, `./v4/core`, `./locales`, …), so there is no "import by path" escape like Effect's. Dropping the locales would need a custom Metro `resolveRequest` stub, which I did not try.
- **`@zod/mini`** (new in 4.6) is a one-line re-export of `zod/mini` with `zod` as a peer, so it costs the same.
- **Under Vite both are small,** and Rolldown tree-shakes either import style. Watch out with esbuild only (not used by Vite 8 production builds): `import { z } from "zod/mini"` defeats its tree-shaking (85 kB gz against 6.2 kB).
- **Published claims agree with the Vite numbers:** Valibot "starting at less than 700 bytes" ([README](https://github.com/open-circle/valibot#readme)); Zod Mini 4.0 kB gz for a three-field object ([Zod Mini docs](https://zod.dev/packages/mini)). Neither publishes a no-tree-shaking figure.
- **Baseline:** hand-written guards cost nothing extra. Zod is already in `node_modules` only through `@stryker-mutator/core` (dev), so nothing is shared with the app bundle today.

## 2. Runtimes

| Runtime                                  | Valibot 1.6.0 | Zod Mini 4.6.7 | Polyfills |
| ---------------------------------------- | ------------- | -------------- | --------- |
| Hermes (RN 0.88.1, Expo 58)              | Compiles clean | Compiles clean | None      |
| Vite 8 (Rolldown 1.4 / 1.5)              | Bundles and runs | Bundles and runs | None   |
| Supabase Edge runtime (`npm:` specifier) | Runs          | Runs           | None      |

**Hermes.**

- `hermesc` (the repo's `hermes-compiler`) compiled both full Metro bundles with no errors. I could not execute them on a Hermes VM: the repo has no `hermes` runner, and installing one in scratch was blocked in this session. Runtime evidence is from the code and the issue trackers below.
- **Valibot** uses no engine-specific globals except `Intl.Segmenter`, and only in the `graphemes` family of actions, which this schema doesn't use. No `eval`/`new Function`. Neither the docs nor the issue tracker mention Hermes or React Native problems (search of `open-circle/valibot` issues for "hermes OR react-native": no results). Its docs list Node, Bun and Deno as supported runtimes ([installation guide](https://valibot.dev/guides/installation/)), and say nothing about React Native.
- **Zod** had three React Native / Hermes bugs early in v4, all fixed: "Cannot call a class as a function" under Metro package exports ([#4148](https://github.com/colinhacks/zod/issues/4148), fixed in 3.25.24), `navigator.userAgent` undefined on RN ([#4690](https://github.com/colinhacks/zod/issues/4690), fixed in 3.25.64), and Hermes not calling `Symbol.hasInstance` ([#5070](https://github.com/colinhacks/zod/issues/5070), fixed in 4.0.17). The maintainer said in #4690 they were "still working on adding tests against Hermes"; I found no Hermes tests in the repo.
- **Zod generates code at runtime.** Object parsing takes a fast path built with `new Function` when `allowsEval` succeeds (`zod/v4/core/schemas.js` lines 1193 to 1210; the probe is `new F("")` in `util.js` lines 218 to 234), and `zod/compile` can compile every schema. Hermes supports `Function`/global `eval` and only excludes local-mode `eval` ([Hermes Features](https://github.com/facebook/hermes/blob/main/doc/Features.md)), so the fast path would run, but as source compiled at runtime by an engine with no JIT. Whether that is slower than Zod's interpreter on Hermes is unmeasured. `z.config({ jitless: true })` turns it off ([Zod compile docs](https://zod.dev/compile)).

**Vite 8.** Rolldown 1.4.0 (the repo's) and 1.5.1 (current Vite 8.4.4) bundle both cleanly, and the output decodes correctly in Node. Neither library needs a Node built-in.

**Supabase Edge runtime.** A probe function in the local image `public.ecr.aws/supabase/edge-runtime:v1.74.2` (reports `Deno/2.1.4 (variant; SupabaseEdgeRuntime/1.74.2)`) imported `npm:valibot@1.6.0` and `npm:zod@4.6.7/mini` and decoded a good and a bad reply with each. Both returned the expected output and paths. In that runtime Zod's `allowsEval` is `true`. `deno check` passes under Deno 2.9.8. Valibot is also on JSR as `jsr:@valibot/valibot`.

## 3. Unknown keys, and decoding only the fields read

Both have the same three modes, verified in Node:

| Behaviour            | Valibot                 | Zod Mini                 |
| -------------------- | ----------------------- | ------------------------ |
| Stripped (default)   | `v.object`              | `z.object`               |
| Kept                 | `v.looseObject`         | `z.looseObject`          |
| Refused              | `v.strictObject` → `Invalid key: Expected never but received "b"` | `z.strictObject` → `unrecognized_keys` issue |
| Typed rest           | `v.objectWithRest`      | `z.catchall`             |

Decoding only the fields Watchline reads is the default in both: declare those fields with `object` and every other key is ignored on input and dropped from the output. Neither rejects extra keys unless you ask. Sources: [Valibot object schemas](https://valibot.dev/guides/objects/), [Zod objects](https://zod.dev/api?id=objects).

## 4. Decode failures

Verified with `{ id: 1.5, nested: { list: [1, "x"] } }`:

| | Valibot | Zod Mini |
| - | - | - |
| Throwing call | `v.parse(schema, x)` throws `ValiError` (an `Error`) | `schema.parse(x)` / `z.parse` throws `$ZodError` (an `Error`, `z.core.$ZodError`) |
| Non-throwing call | `v.safeParse` → `{ success, output, issues }` | `safeParse` → `{ success, data, error }` |
| Issues collected | All by default; `{ abortEarly: true }` stops at the first | All |
| Path | `issue.path` is an array of `{ type, origin, input, key, value }`; `v.getDotPath(issue)` → `"nested.list.1"` | `issue.path` is `["nested", "list", 1]`; `z.prettifyError` → `→ at nested.list[1]` |
| Message | `Invalid integer: Received 1.5` (English built in) | `Invalid input` until you load a locale (`z.config(z.locales.en())` → `Invalid input: expected int, received number`). Mini has no default locale ([docs](https://zod.dev/packages/mini?id=no-default-locale)) |
| Raw input in the issue | **Yes**: `issue.input`, path items' `input` and `value`, and the message quotes the received value (`received "secret-abc"`) | No, unless `reportInput: true` |
| Throw your own `Error` subclass | Not built in. `safeParse`, then throw | Not documented. `safeParse`, then throw. Internal `z.core._parse(MyError)` does throw a caller's class (verified), but it is underscore-prefixed |

For Watchline's error reports (ADR 0030 treats them as diagnostics), Valibot's issues and messages carry the bad value itself, so a reply's contents could land in a report unless the adapter keeps only the path and kind. Zod's issues carry only the expected and received *types*.

## 5. Docs for agents, and API stability

**Agent docs.**

- **Valibot:** [llms.txt](https://valibot.dev/llms.txt) plus `llms-full.txt` (1.1 MB), `llms-guides.txt`, `llms-api.txt`; a Markdown copy of every page (`.md` suffix or `Accept: text/markdown`); a free MCP server at `https://valibot.dev/mcp`; and an official agent skill, `open-circle/agent-skills` → `skills/valibot/SKILL.md` ([coding agents guide](https://valibot.dev/guides/coding-agents/)).
- **Zod:** [llms.txt](https://zod.dev/llms.txt) and `llms-full.txt` (288 kB). The Zod Mini page is one section; the rest of the docs show Mini syntax in tabs. No MCP server or skill found.
- **Neither npm package ships AGENTS.md or llms.txt** (checked the installed `valibot@1.6.0` and `zod@4.6.7`). Both GitHub repos have an `AGENTS.md`/`CLAUDE.md`, but for contributors, not users. So an agent here would read the website docs or the `.d.ts` files, not a file in `node_modules` as with Effect.
- **Not measured:** how well agents write each. One risk, an inference only: most Zod in training data is classic method chaining (`z.string().optional()`), which Zod Mini doesn't support. The typecheck would catch it.

**Stability.**

- **Valibot:** 1.0.0 on 2025-03-19, then minors only, up to 1.6.0 on 2026-12-04, released about every two to four months (`npm view valibot time`). Recent minors are additions, TypeScript-performance changes and bug fixes, with one type deprecated in 1.6.0 ([v1.6.0](https://github.com/open-circle/valibot/releases/tag/v1.6.0), [v1.5.0](https://github.com/open-circle/valibot/releases/tag/v1.5.0)). A v2 is discussed in open issues (e.g. [#1389](https://github.com/open-circle/valibot/issues/1389), [#1467](https://github.com/open-circle/valibot/issues/1467) "ESM-only distribution") but has no release date. The repo moved from `fabian-hiller/valibot` to `open-circle/valibot`.
- **Zod:** 4.0.0 on 2025-07-09, then minors up to 4.6.7 on 2026-10-12 (`npm view zod time`). `zod/mini` has been in the package since 4.0, and the `zod/v4/*` subpaths are documented as permanent ([versioning in Zod 4](https://github.com/colinhacks/zod/issues/4371)). 4.6 added `@zod/mini`, `.validate()` and `z.withParser()` ([v4.6.0](https://github.com/colinhacks/zod/releases/tag/v4.6.0)). The docs advise regular Zod "unless you have uncommonly strict constraints around bundle size" ([Zod Mini docs](https://zod.dev/packages/mini?id=when-not-to-use-zod-mini)), so Mini is the secondary API.
- Both use semver, and both are Standard Schema implementations.

## Not verified

- Neither library was executed on a Hermes VM or a device. Evidence is a clean `hermesc` compile, a scan of engine-specific globals, and the issue trackers.
- Zod's `new Function` fast path on Hermes: whether it runs faster or slower than `jitless`.
- Whether a Metro `resolveRequest` stub can drop Zod's locales, and what Expo's opt-in tree-shaking would do.
- Agent quality for either library.

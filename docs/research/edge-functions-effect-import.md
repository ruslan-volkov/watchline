# How Edge Functions would import Effect (2026-12-13)

Research for [#274](https://github.com/ruslan-volkov/watchline/issues/274), part of the map [#252](https://github.com/ruslan-volkov/watchline/issues/252) "Should Watchline adopt Effect?". Target: `effect@4.2.1`.

Each fact is marked:

- **[experiment]**: verified by a local experiment described here.
- **[docs]**: from first-party docs or source code.
- **[inferred]**: reasoned from the two above, not observed.

## Answer

The import itself is easy. A per-function `deno.json` mapping `"effect": "npm:effect@4.2.1"` lets the code write `import * as Effect from 'effect/Effect'`. That form works in Deno, in the Supabase Edge runtime and in Jest, and Jest needs only a `transformIgnorePatterns` exception. The inline `npm:effect@4.2.1/Effect` form also works in Deno, but Jest then needs a `moduleNameMapper` as well. A Jest test can stop the Deno pin and the workspace's `package.json` from drifting apart.

**The cost is deploy size and cold start, not the import.** The Supabase Edge bundler puts the whole npm package into the function's eszip: every file of `effect`, which is 79 MB unpacked across 4,707 files. Which modules the function uses makes no difference.

- An Effect function's bundle is 79.5 MB raw and 13.5 MB brotli-compressed. Today's `sync-media` is 8.4 MB raw and 0.8 MB compressed.
- Supabase's limits are 20 MB for a function bundled locally with Docker and 5 MB for one bundled server-side. Our deploy workflow bundles server-side (`--use-api`).
- So `npm:effect` probably fails our current deploy. It would probably fit if the workflow bundled with Docker instead. Neither was tried against a hosted project.
- Cold boot in the local Edge runtime rises from about 50 ms (supabase-js) to about 300 ms (median), and the cost is the same for `Effect.succeed` alone.

Loading Effect from `https://esm.sh/effect@4.2.1/` instead produces a 0.19 MB compressed bundle that boots in about 70 ms. The price is a third-party CDN in the deploy path.

## 1. `npm:` specifier versus an import map

| Fact                                                                                                                                                                                                                                                                                                                                     | Kind             | Source                                                                                     |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- | ------------------------------------------------------------------------------------------ |
| Supabase recommends npm packages via `npm:` and "Each function should have its own `deno.json` file to manage dependencies". `import_map.json` is "a legacy way", and `deno.json` takes precedence. A global `deno.json` in `supabase/functions` is possible for local development "but this approach is not recommended for deployment" | docs             | [Supabase: Managing dependencies](https://supabase.com/docs/guides/functions/dependencies) |
| The CLI picks a function's import map in this order: `--import-map` flag, then `[functions.<name>] import_map` in `config.toml`, then `<fn>/deno.json`, `<fn>/deno.jsonc`, `<fn>/import_map.json` (deprecated), and finally the global `supabase/functions/import_map.json` (deprecated)                                                 | docs             | CLI v2.109.1 `apps/cli-go/internal/functions/deploy/deploy.go`, `GetFunctionConfig`        |
| A `deno.json` that holds only `"importMap": "<path>"` is followed to that file, and both files are uploaded                                                                                                                                                                                                                              | docs             | CLI v2.109.1 `apps/cli-go/pkg/function/deno.go`, `LoadAsDeno` / `IsReference`              |
| Today no function has a `deno.json`. All use inline `npm:@supabase/supabase-js@2`, a major-only range                                                                                                                                                                                                                                    | experiment       | `grep` of `supabase/functions`                                                             |
| `deno.json` with `{"imports": {"effect": "npm:effect@4.2.1"}}` also resolves subpaths: `effect/Effect`, `effect/Schema`, `effect/Schedule` and `effect/Data` pass `deno check` and run under Deno 2.9.8, with no `"effect/"` entry                                                                                                       | experiment       | probe below                                                                                |
| The Edge runtime image the CLI uses (`edge-runtime:v1.74.2`, "compatible with Deno v2.1.4") bundles and runs the same mapped probe                                                                                                                                                                                                       | experiment       | probe below                                                                                |
| A shared map works too: each function's `deno.json` is `{"importMap": "../_shared/import_map.json"}`, and that map has `"effect/": "npm:/effect@4.2.1/"`. Deno and the Edge runtime both accept it. A plain import map needs the trailing-slash entry: with only `"effect"`, `deno check` fails on `effect/Effect`                       | experiment       | probe below                                                                                |
| Inline `npm:effect@4.2.1/Effect` produces the same bundle (79,466,281 bytes, against 79,466,099 mapped) and the same boot time                                                                                                                                                                                                           | experiment       | probe below                                                                                |
| Running Deno on a function with a `deno.json` writes a `deno.lock` next to it. The repo's `.gitignore` does not cover it, and the CLI does not upload it: only `deno.json`, the import map and the local files the entrypoint reaches are sent                                                                                           | experiment, docs | probe; CLI `writeForm` / `WalkImportPaths`                                                 |

**Why the import map is better here:**

- **Jest.** Code that imports `effect/Effect` resolves through `node_modules` under Jest with no mapper.
- **Pinning.** The version is written once per function, not on every import line.
- **Bundle and boot cost.** These are the same either way.

**Constraint from ADR 0009 and ADR 0006.** `packages/client` imports `sync-media/catalogue.ts`, `freshness.ts` and `fixtures.ts`, and the mobile app imports `recommend-media/rules.ts`. Metro and Vite cannot resolve `npm:` specifiers. A bare `effect` import in those files would resolve, but it would bring Effect into the apps, which #257 judged not worth it. So those shared files must stay Effect-free. `tmdbCatalogue.ts` and `sync.ts` are not shared and can use Effect. [inferred, from `.dependency-cruiser.cjs` and ADR 0009]

## 2. Keeping the Deno pin and `package.json` in step

| Fact                                                                                                                                                                                                                                                               | Kind           | Source                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------- | ------------------------------------------------------------- |
| With a per-function `deno.json` pinned to `npm:effect@4.2.0`, local `deno check` and `deno info` download and use 4.2.0 from Deno's own cache. They ignore the repo's `node_modules/effect` (4.2.1) and give no warning. So Deno and Jest can drift apart silently | experiment     | probe below                                                   |
| `effect@4.2.1` has no dependencies, so an exact `npm:effect@4.2.1` fixes everything that ships. No lockfile reaches the deploy, so a range such as `@4` would resolve to whatever is newest at deploy time                                                         | docs, inferred | `npm view effect@4.2.1 dependencies` (empty); CLI upload code |
| `effect/package.json` is importable from Node (`require('effect/package.json').version` returns `4.2.1`)                                                                                                                                                           | experiment     | node                                                          |
| A Jest test in the `functions` project can read every `supabase/functions/*/deno.json` and expect `imports.effect` to equal `` `npm:effect@${require('effect/package.json').version}` ``. It passed with matching pins and failed on 4.2.0 against 4.2.1           | experiment     | probe below                                                   |
| `npm run check:deps` raises nothing when `supabase/functions` imports `effect`. No rule covers the Edge Functions' npm imports                                                                                                                                     | experiment     | `depcruise supabase/functions`                                |

**Proposal:**

- Put `effect` at an exact version (`"effect": "4.2.1"`, no caret) in the root `devDependencies`, or in whichever package already declares it.
- Pin each function's `deno.json` (or one shared import map) at the same version.
- Add the Jest pin test above, so `npm test` fails the moment the two disagree.

## 3. Does `supabase functions deploy` bundle it correctly?

**Deploy modes.** The repo deploys with `supabase functions deploy --use-api` (`.github/workflows/deploy-supabase.yml`, CLI 2.109.1; `docs/deployment.md`).

- In this mode the CLI uploads `deno.json` (and any import map it points to) plus the local files the entrypoint reaches. Supabase resolves `npm:` packages and bundles on its servers. [docs, CLI `pkg/function/deploy.go` `writeForm`]
- Without `--use-api`, the default is a hidden `--use-docker=true`. The CLI then bundles locally in `utils.Config.EdgeRuntime.Image` and uploads a brotli-compressed eszip with the magic number `EZBR`. If Docker is not running, it falls back to the API. [docs, CLI `cmd/functions.go`, `internal/functions/deploy/deploy.go`, `pkg/function/bundle.go`]

**How the bundler packs an npm package.** The Edge runtime adds each npm package's folder recursively (`builder.add_dir_recursive(&folder)`). That includes source, `.d.ts` files and maps, not only the modules the function reaches. This was still true in v1.81.0, the latest release. [docs, `supabase/edge-runtime` `crates/deno_facade/eszip/vfs.rs`, `build_npm_vfs`]

**Limits.** "20MB bundled locally with the CLI, or 5MB bundled server-side". Over the limit, the error is "Function source code exceeds the maximum deployment size", and the documented fix is `--use-docker`. [docs, [Limits](https://supabase.com/docs/guides/functions/limits), [Bundle size issues](https://supabase.com/docs/guides/troubleshooting/edge-function-bundle-size-issues)]

**Measured bundles.** Bundled with `edge-runtime:v1.74.2 bundle`, sizes in bytes. "Brotli q6" approximates what the CLI uploads: the Go `brotli.NewWriter` default is quality 6.

| Function                                                                            | eszip raw  | gzip -9    | brotli q6      | brotli q11 |
| ----------------------------------------------------------------------------------- | ---------- | ---------- | -------------- | ---------- |
| Empty `Deno.serve`                                                                  | 848        | –          | –              | –          |
| `sync-media` as it is today (supabase-js)                                           | 8,382,041  | 1,788,564  | **792,653**    | 636,261    |
| `npm:@supabase/supabase-js@2` only                                                  | 8,287,081  | –          | –              | –          |
| `npm:effect@4.2.1`, `Effect.succeed` only                                           | 79,462,575 | –          | –              | –          |
| `npm:effect@4.2.1`: retry, timeout, `TaggedError`, Schema decode (mapped or inline) | 79,466,099 | 16,341,754 | **13,476,415** | 10,988,316 |
| Same code from `https://esm.sh/effect@4.2.1/`                                       | 672,139    | –          | **186,895**    | –          |

[experiment]

**What this means:**

- **Server-side limit.** `sync-media`'s raw eszip (8.4 MB) is already above 5 MB, and it deploys today through `--use-api`. So the server-side limit cannot apply to the raw eszip, as long as the hosted bundler packs npm packages the same way (the source says it does). It most likely applies to the compressed size. Effect's 13.5 MB compressed is then above 5 MB, and **`--use-api` would reject a function that imports `npm:effect`**. [inferred]
- **Docker bundling.** It would probably be accepted: 13.5 MB is under 20 MB. That means changing the workflow from `--use-api` to the default Docker bundling. GitHub's Ubuntu runners have Docker. The workflow deploys every function whenever one changes, so only the functions that import Effect would grow, but all of them get bundled in Docker. [inferred]
- **Not verified.** Nothing was deployed. The only way to settle this is one deploy of a probe function to staging, by a human.
- **Precedent.** A GitHub issue reports an undocumented failure around 4 MB ([supabase/cli#5076](https://github.com/supabase/cli/issues/5076), closed as stale without an answer). So the limits as enforced may not match the docs.

## 4. Cold start and bundle size with retry, timeout and Schema

**Bundle size.** See the table in §3.

- On Deno, the bundle does not depend on which Effect modules are used. The whole 79 MB package ships, so the ~16 kB / ~29 kB gzipped figures from #253 (Rolldown, tree-shaken) do not apply to Edge Functions. [experiment]
- `deno info` reports the probe at 75.34 MB. It is the size check Supabase's docs suggest. [experiment]

**Cold boot.**

_Method:_

- A main service in `edge-runtime:v1.74.2` creates a fresh user worker for every request (`EdgeRuntime.userWorkers.create({ forceCreate: true, maybeEszip })`) from the eszip, as a hosted deploy runs it.
- It times `create` (the boot) and boot plus the first request.
- Each function ran 12 rounds, interleaved, on a laptop shared with a running Supabase stack, so the numbers are noisy.
- The probe's first request includes about 30 ms of deliberate retry backoff.

_Results,_ in ms:

| Function                                    | Boot median (min to max) | Boot + first request, median |
| ------------------------------------------- | ------------------------ | ---------------------------- |
| Empty `Deno.serve`                          | 26 (18 to 189)           | 30                           |
| supabase-js only                            | 53 (30 to 744)           | 114                          |
| `npm:effect`, `Effect.succeed` only         | 274 (112 to 803)         | 290                          |
| `npm:effect` with retry, timeout and Schema | 304 (146 to 549)         | 370                          |
| The same from esm.sh                        | 69 (49 to 221)           | 134                          |

[experiment]

_What this means:_

- Boot time follows the size of the eszip, not the Effect modules in use. `Effect.succeed` alone costs about as much as the full probe. This suggests the cost is loading the 79 MB package archive. [inferred]
- Hosted numbers will differ in absolute terms, but the gap should stay: about +250 ms per cold start for `npm:effect`, and about +15 ms for esm.sh. [inferred]
- Supabase's own published boot figures (supabase-js: 275 ms down to 25 ms after its 2024 eszip change) are in the same range as the local supabase-js number. [docs, [Edge Functions are now 2x smaller and boot 3x faster](https://supabase.com/blog/edge-functions-faster-smaller)]

## 5. Do the plain-Node rule tests still run in Jest?

Yes, with one config change. [experiment]

**Without the change.** I put a rules file under `supabase/functions/` that imports `effect/Data`, `effect/Effect`, `effect/Schedule` and `effect/Schema` (the bare form, as through the import map), with tests for retry, decode and a tagged failure. With the current `jest.config.js` it fails: "Must use import to load ES Module: …/node_modules/effect/dist/Effect.js". That happens under Node 24.22.1 too, because Jest's runtime is CommonJS here.

**`/node_modules/(?!effect/)` on its own breaks the project.** The `functions` project uses `preset: 'jest-expo'`. Replacing its `transformIgnorePatterns` with that pattern makes all 27 suites fail, because jest-expo's own allow-list (react-native, expo, …) is lost.

**The change that works.** Extend jest-expo's first pattern instead:

```js
transformIgnorePatterns: require('jest-expo/jest-preset').transformIgnorePatterns.map(
  (pattern, i) => (i === 0 ? pattern.replace('(?!(', '(?!(effect/|') : pattern),
),
```

With this, the whole `functions` project passed: 27 suites, 230 tests, including the Effect probe. Unlike the `packages/*` projects on `prototype/effect-nas-client`, no extra `transform` entry is needed, because jest-expo's Babel transform already covers `.js`.

**If the code uses inline `npm:effect@4.2.1/...` specifiers,** Jest also needs `moduleNameMapper: { '^npm:effect@[^/]+/(.+)$': 'effect/$1' }`. Without it: "Cannot find module 'npm:effect@4.2.1/Data'". With it: 27 suites passed. Today's `npm:@supabase/supabase-js@2` imports never hit this, because the tested modules import it as a type only and Babel erases those imports.

**Jest needs `effect` installed in `node_modules`.** I used `npm install --no-save effect@4.2.1` for the experiment. For real, it needs a `package.json` entry (§2).

## 6. Alternatives that avoid the 79 MB package

| Option                                                                              | Size and boot                                                                                                                                   | Cost                                                                                                                                                                                                                                                   |
| ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `npm:effect` with Docker bundling (`supabase functions deploy` without `--use-api`) | 13.5 MB compressed, ~300 ms boot                                                                                                                | Workflow change (Docker on the runner). The hosted 20 MB limit is unverified. Every function that imports Effect boots ~250 ms slower                                                                                                                  |
| esm.sh, `"effect/": "https://esm.sh/effect@4.2.1/"` in `deno.json`                  | 0.19 MB compressed, ~70 ms boot. Passes `deno check`, because esm.sh sends `X-TypeScript-Types`. Ran correctly in the Edge runtime [experiment] | A third-party CDN at deploy time (Supabase bundles server-side), and esm.sh's rebuild of the package rather than npm's tarball. No lockfile integrity, because no `deno.lock` is uploaded. Jest still needs the bare import plus `node_modules/effect` |
| A vendored, pre-bundled `effect` file in `supabase/functions/_shared`               | Probably about the esm.sh size [inferred]                                                                                                       | Needs a build script and committed generated code, and types need a separate `.d.ts`. Not tried                                                                                                                                                        |
| Effect is not on JSR                                                                | –                                                                                                                                               | `jsr.io/api/scopes/effect/packages` returns no packages [experiment]                                                                                                                                                                                   |

## Not verified

- Whether hosted `--use-api` rejects a function that imports `npm:effect`, and whether Docker-bundled 13.5 MB is accepted. Settling it takes one staging deploy by a human.
- The 5 MB versus 20 MB limits: whether they apply to the compressed upload, the server-side eszip or something else. The docs do not say.
- Cold start on hosted Supabase. All timings are from the local `edge-runtime:v1.74.2`, with noisy medians.

## New open question

**Nothing typechecks the Edge Functions today.**

- `npm run typecheck` covers apps, packages, `.sandcastle` and `scripts`, but not `supabase/functions`, and CI runs no `deno check`. Jest compiles with Babel, which strips types without checking them.
- The files that `packages/client` and `apps/mobile` import are checked only indirectly, through those projects.
- Effect's value comes mostly from its types (typed errors and requirements, Schema-derived types). Effect code in `sync-media` would therefore go unchecked unless a `deno check supabase/functions/*/index.ts` step is added. It passes today. [experiment]

## Probes

All probes were in `/tmp/effprobe` and are not committed.

- **Functions** `baseline`, `supabasejs`, `core`, `mapped` (`deno.json` map), `inline` (`npm:` specifiers), `esmsh` and `refd` (`deno.json` → `../_shared/import_map.json`).
- **The probe's logic** (`rules.ts`): `Effect.tryPromise` → a `Data.TaggedError` on a non-200 status → `Schema.decodeUnknownEffect(Struct)` → `Effect.timeout('2 seconds')` → `Effect.retry({ schedule: Schedule.exponential('10 millis'), times: 3 })`. A fake fetch returns 503 twice, then 200.
- **Bundles:** `docker run public.ecr.aws/supabase/edge-runtime:v1.74.2 bundle --entrypoint … --output …`. The repo's `sync-media` was mounted read-only.
- **Boot timing:** a main service that calls `EdgeRuntime.userWorkers.create({ forceCreate: true, maybeEszip, … })` for each request.
- **Jest:** a temporary `supabase/functions/zz-probe/` with the rules file, its test and the pin test, run with `npx jest --selectProjects functions`. It was then removed and `jest.config.js` restored.

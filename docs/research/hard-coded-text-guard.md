# What can catch new hard-coded user-facing text in this stack?

Research for issue #284 (map #281). Findings dated **2026-12-14**. Docs and changelogs were read that day. Every candidate was **run on this repo's code** (commit `5226112`) with the Biome in `node_modules` (2.6.9). ESLint was run in a scratch directory and the repo was not changed.

Repo context checked: `biome.json` (Biome 2.6.9, `recommended` preset, `noReactNativeRawText` already set to `error` and skipping `SectionHeader` and `Link`), `package.json` (`npm run check` = `biome check .` + dependency-cruiser + `scripts/checkFileSize.ts` + `scripts/checkComments.ts`), `lefthook.yml` (Biome runs on staged files at commit), `.github/workflows/ci.yml` (`biome ci --error-on-warnings .`), ADR 0028 (each check runs at the cheapest stage that catches it). `apps/mobile` is Expo `~58.1.1` / RN 0.88.1, and `apps/web` is Vite 8 / React 19.3. Both type i18next through `CustomTypeOptions`. dependency-cruiser only sees the module graph, so it cannot help here.

## Summary

|                                                          | Biome GritQL plugin                                                        | Biome JS plugin                                 | `eslint-plugin-i18next`                                       | Custom script (TS compiler API)                    | TypeScript types                                      |
| -------------------------------------------------------- | -------------------------------------------------------------------------- | ----------------------------------------------- | ------------------------------------------------------------- | -------------------------------------------------- | ----------------------------------------------------- |
| Status                                                   | Shipped, no stability label. Plugin crashes fail the run since 2.6.5       | **Developer Preview**: breaks in patch releases | v6.1.5 (2026-06), needs ESLint next to Biome                  | Our own code, like `scripts/comments.ts`           | Built in                                              |
| JSX text, `{'…'}`, templates                             | Yes                                                                        | Yes                                             | Yes (templates only with `should-validate-template`)          | Yes                                                | Only children of our own components                   |
| `title` / `label` / `placeholder` / `accessibilityLabel` | Yes (attribute allowlist)                                                  | Yes                                             | Yes (`mode: 'jsx-only'` + `jsx-attributes.include`)           | Yes                                                | Only props of our own components                      |
| `Alert.alert` arguments                                  | Yes                                                                        | Yes                                             | Only in `mode: 'all'`, which is noisy                         | Yes                                                | Only through a wrapper                                |
| Copy in object literals, `return 'text'`, toasts         | Only with a prose heuristic, which is noisy                                | Same, with more logic available                 | `mode: 'all'`, noisy (930+ hits)                              | Yes, with any rule you write                       | Yes for `domain`, through return types of code unions |
| `packages/domain` text                                   | A path-scoped prose rule: 23 hits, 3 false                                 | Same                                            | `mode: 'all'` + typed linting: 53 hits                        | Yes                                                | **Best fit**: `: SomeCode` return types               |
| Glyphs `·` `▾`, keys, `testID`                           | Not flagged by construction                                                | Not flagged                                     | `▾` / `▸` flagged and `·` not, `testID` flagged unless listed | Up to you                                          | n/a                                                   |
| Added CI time (501 files)                                | **+10–30 ms** (measured)                                                   | Not measured                                    | **~1.05 s** untyped (measured), more if typed                 | ~0.8–1.0 s (the comments script, measured)         | 0 (`tsc` already runs)                                |
| Pre-commit                                               | Free, since it runs inside the existing Biome hook                         | Same                                            | A new hook job                                                | A new hook job                                     | Already in the hook                                   |
| Mobile and web alike                                     | Yes                                                                        | Yes                                             | Yes                                                           | Yes                                                | Yes                                                   |
| Rolling out over ~325 existing strings                   | `includes` per plugin (a shrinking list of negated globs), or `--suppress` | Same                                            | `eslint-disable` or `ignores`                                 | A per-file baseline ratchet, like the comments one | Per annotated function                                |

**Recommendation:** use **Biome GritQL plugins**: three app rules (JSX text, copy props, `Alert.alert`) in `biome.json`, scoped with `includes` to `apps/mobile/**` and `apps/web/**` and excluding tests. Add **code-union return types** in `packages/domain`, so `tsc` rejects returned text, and optionally a path-scoped GritQL prose rule there. This runs in the existing Biome step and hook for about 20 ms. It does not bring back ESLint, and it covers both apps. It misses copy held in object literals and helper returns (`title: '…'`, `return '…'`), about 67 lines on mobile today. Those are caught only by review, or by a broader heuristic that has to be tuned against tests and the catalogue files. Do not bring back ESLint for this: it does no better on the important cases unless you turn on `mode: 'all'`, which floods the catalogue files.

## Biome GritQL plugins

**What the docs say** (https://biomejs.dev/linter/plugins/):

- Plugins are listed in a top-level `plugins` array. An entry can be a path or `{ "path", "includes" }`, and `includes` takes globs, including negated ones such as `!src/**/*.test.ts`.
- `register_diagnostic(span, message, severity?, fix_kind?)`. Severity is `hint`, `info`, `warn` or `error`, with `error` as the default.
- Suppression works: `// biome-ignore lint/plugin/<file-name-without-.grit>: reason`.
- Limitation: GritQL plugins "run on every file" and "cannot use information such as the semantic model or the path of the file". Path scoping is therefore done with `includes`, not inside the pattern.

**From the changelog** (https://github.com/biomejs/biome/blob/main/packages/%40biomejs/biome/CHANGELOG.md):

- `includes` was added in #9171.
- Since #12264 (2.6.2), `includes` globs are matched relative to the config file. So `apps/mobile/**` works from the repo-root `biome.json`. I confirmed this: from a config in another directory, root-relative globs matched nothing.
- #12858 (2.6.5): a plugin that throws now reports an error, so the check exits non-zero.
- #12955 (2.6.7): Biome errors when a configured plugin is unavailable, so a plugin is never skipped silently.
- #12602 (2.6.8): `biome lint --suppress` writes `biome-ignore lint/plugin/<name>` comments.
- #13344 (2.6.9): GritQL performance no longer degrades quadratically with the number of matches.
- #12063 (2.6.x): `contains` followed by more conditions now tries every match.
- The plugins page gives no stability label for GritQL plugins, unlike the JS plugins.

**Tried here.** The three plugins are in the appendix.

- A sample file was checked first. Flagged: `<Text>Bonjour</Text>`, `{'Salut'}`, `title="Valider"`, `placeholder={'Rechercher'}`, `accessibilityLabel="Fermer"`, ``title={`Hello ${x}`}``, `{ok ? 'Oui' : 'Non'}` (one report per ternary) and `Alert.alert('Supprimer ?', …)`. Not flagged: `<Text>·</Text>`, `<Text> ▾ </Text>`, ``{`« ${m} »`}`` (only the template's literal chunks are tested), `testID="screen-root"`, `label={t('k')}`, `Alert.alert(t('a'), t('b'))`. A `biome-ignore lint/plugin/no-jsx-text` comment suppressed one report.
- On `apps/mobile/{src,app}`, `apps/web/src` and `packages/domain/src`: **mobile 243 reports** (160 JSX text, 69 props, 14 `Alert.alert`), **web 0** (which matches the map's "web app clean"), domain 0 (the domain holds no JSX).
- False positives seen: the brand `Watchline`, `NAS`, the placeholders `toi@exemple.com` and `` `192.168.1.20:${port}` ``. Each needs a suppression or a catalogue key.
- **Misses** (lines that a two-word prose regex finds in mobile and the three rules don't, 67 lines): copy in object literals (`title: 'Demande en attente'`, `message: 'Mis en pause'`, `hint: '…'`), `return '…'` in copy helpers (`features/nas/arrCopy.ts`, `features/friends/activityCopy.ts`), ternaries inside props (`accessibilityLabel={v === 'list' ? 'Vue liste' : 'Vue calendrier'}`, easy to add), `Alert.alert` button `text`, the notification channel `name`, and toast `message`s. A string moved into a `const` and then rendered is also missed: GritQL has no semantic model, so a variable cannot be followed.
- **Domain prose rule** (`packages/domain/src/**` without tests: a string literal or template chunk with two words, `\p{L}\s+\p{L}`): 23 reports in 50 files. 20 are real French copy (`nas/state`, timeline labels). The other 3 are TMDB status codes (`'In Production'`, `'Post Production'`, `'Returning Series'`), which need a suppression. Run over all three trees with exclusions for `new Error`, `throw` and `console`, the same heuristic gave 947 reports, mostly test names, Tailwind class strings and the catalogue files. As an app-wide net it needs the tests and `messages.ts` excluded through `includes`, and a `className` exclusion.
- **Cost:** `biome ci` on `apps packages scripts supabase` (501 files) took 0.15 s wall time without the plugins and 0.16–0.18 s with all four (Biome itself reports 85–145 ms against 98–111 ms). That is noise next to `npm ci`.
- Gotcha: a regex with a capturing group, such as `r"^(title|label)$"`, fails with "regex pattern matched 1 variables, but expected 0". Use `(?:…)`.

## Biome JavaScript plugins

- The Biome v2.6 release (2026-10-15, https://biomejs.dev/blog/biome-v2-6/) added rules written in JS/TS. A rule is a `defineRule({ query: ast("JSX_TEXT"), run(node) { … } })` call from `@biomejs/runtime/plugin`, and it reports through `registerDiagnostic(node, severity, message)`.
- The docs label them **Developer Preview**: "Breaking changes can happen in patch releases, and some features are missing." The tracking issue biomejs/biome#11420 is still open. It lists rule options and type inference as future possibilities, and says only a subset of the semantic model is exposed.
- The API was still changing in 2.6.x patches. 2.6.7 removed `semantic()` and added `grit()` queries. 2.6.9 added trivia APIs and new nursery rules for plugin authors.
- Tried here: a 10-line `JSX_TEXT` rule ran on 2.6.9 and flagged the same JSX text as the GritQL rule.
- **Gain over GritQL:** ordinary code (an allowlist of words, property names), and the semantic model to follow a `const`.
- **Cost:** API churn in patch releases while this repo pins `@biomejs/biome` exactly. The docs say "a slow plugin slows Biome for everyone". CI time was not measured.

## `eslint-plugin-i18next`

**What the source says** (https://github.com/edvardchen/eslint-plugin-i18next, `docs/rules/no-literal-string.md`, `lib/options/defaults.js`, `lib/rules/no-literal-string.js`):

- The only rule is `no-literal-string`. Its default `mode` is `jsx-text-only`. `jsx-only` adds JSX attributes, and `all` checks every literal. `should-validate-template` defaults to `false`.
- Defaults:
  - `jsx-attributes.exclude` is `className, styleName, style, type, key, id, width, height`. `testID` is not in it.
  - `words.exclude` is ASCII punctuation and digits, `[A-Z_-]+`, HTML entities and emoji. Patterns are full-match.
  - `callees.exclude` includes `t` and `i18n`, plus DOM helpers.
  - All-caps `const` names (`const A_B = '…'`) are skipped.
- With typed linting (`parserServices`), a literal whose contextual type is a string-literal union is skipped.
- Latest version is 6.1.5 (npm, 2026-06-28). It declares no `peerDependencies`. ESLint 10.17.0 is current, and I ran it under **ESLint 9.39.5** with `typescript-eslint` 8.76.0 (85 packages, 47 MB).

**Tried here** (180 non-test files from the same four trees):

- `mode: 'jsx-only'` with `jsx-attributes.include` set to the copy props: **mobile 163, web 5, domain 0**, in about **1.05 s**. The 5 web reports are all false:
  - The glyphs `{open ? '▾' : '▸'}`, twice.
  - Three keys passed to `shared('progress.counts', …)`. The callee `shared` is not in the default `callees.exclude`, so it would have to be added.
- In the sample, `·` was **not** flagged but `▾` **was**. `Alert.alert` was not checked in `jsx-only`, and templates were skipped by default.
- `mode: 'all'`: mobile 605, web 325, domain 107. These are mostly the catalogue files themselves (`messages.ts`), codes (`'sent'`, `'movie'`), analytics event names and `db.ts`.
- `mode: 'all'` with typed linting on `packages/domain`: 107 reports dropped to 53 (code unions were skipped). What was left was real French plus generated `db.ts` enums, in 1.5 s for that package alone.

**Cost:**

- A second linter and config next to Biome, a new CI step and hook job, and ESLint's dependency tree.
- Typed linting uses the TypeScript JS API (6.x), while the repo typechecks with `typescript7`.
- Oxlint can run ESLint v9 plugins through `jsPlugins`. That support is alpha and has no type-aware rules (https://oxc.rs/docs/guide/usage/linter/js-plugins.html). It was not tried.

## A custom script

- The repo already does this for comments. `scripts/comments.ts` parses each file with `ts.createSourceFile`, and `scripts/checkComments.ts` holds every file to a count in a baseline JSON that may only go down. It runs in `npm run check`, in CI and in the hook. One full run over 458 tracked TS files took **0.8–1.0 s**.
- A `checkCopy.ts` built the same way could catch everything the GritQL rules do. It could also catch property-name rules (`title`, `message`, `hint`, `text`, `name` in object literals), `return '…'` outside catalogue files, and calls such as `setToast`.
- A **ratchet** fits the migration: today's ~325 strings become the baseline, each move lowers it, and new text fails at once.
- Following a `const`, or skipping literals by contextual type, needs a `ts.Program`. That costs seconds, the same as typed ESLint.
- **Cost:** code and tests to own, and about one second added to each `check`.

## TypeScript

- i18next has **no option to brand `t()`'s return value**. The documented `CustomTypeOptions` (`resources`, `defaultNS`, `returnNull`, `returnEmptyString`, `strictKeyChecks`, `enableSelector`, …) control keys and values, not a nominal type (https://www.i18next.com/overview/typescript).
- A brand (`type Copy = string & { __copy: true }`) only works if `t()` is wrapped and **our own** components take `Copy`: `Button`/`Pill`/`Counter` `label`, `EmptyState` `title`, `SectionHeader` children.
- React Native's `Text` children and `TextInput.placeholder` stay `ReactNode` / `string`. Interface merging cannot narrow an existing property, so raw text inside `<Text>` is never caught this way.
- **Where types do fit:** `packages/domain`. ADR 0006 and the map already say `domain` returns codes. Annotating those functions with a union of codes (for example `type NasStateCode = 'queued' | 'onNas' | …`) makes `tsc` reject a returned French sentence, and costs nothing because the typecheck already runs in the hook and CI. It only guards functions that carry the annotation.

## Rollout note

All the rules would report ~243 mobile sites on day one. There are three options:

- **(a)** Turn the plugins on in the last ticket of the migration.
- **(b)** Turn them on now, with `includes` listing negated globs for files not yet moved, and delete a glob as each file moves (a ratchet kept in `biome.json`).
- **(c)** `biome lint --suppress` to write `biome-ignore` comments. `scripts/comments.ts` treats `biome-ignore` as a directive, so these don't count against the comment ratchet. They would still be ~243 comments to remove later.

Option (b) needs no new code.

## Appendix: the GritQL plugins that were run

`no-jsx-text.grit`:

```grit
language js

or {
  JsxText() as $s where { $s <: r"(?s).*\p{L}.*" },
  JsxExpressionChild(expression=JsStringLiteralExpression() as $s) where { $s <: r"(?s).*\p{L}.*" },
  JsxExpressionChild(expression=JsTemplateExpression() as $s) where {
    $s <: contains JsTemplateChunkElement() as $c where { $c <: r"(?s).*\p{L}.*" }
  },
  JsxExpressionChild(expression=JsConditionalExpression() as $cond) where {
    $cond <: contains JsStringLiteralExpression() as $s where { $s <: r"(?s).*\p{L}.*" }
  }
} where { register_diagnostic(span=$s, message="Hard-coded text: use t()") }
```

`no-literal-prop.grit`:

```grit
language js

JsxAttribute(name=$name, initializer=JsxAttributeInitializerClause(value=$value)) where {
  $name <: r"^(?:title|label|placeholder|accessibilityLabel|accessibilityHint|aria-label|alt)$",
  $value <: or {
    JsxString() as $s,
    JsxExpressionAttributeValue(expression=JsStringLiteralExpression() as $s),
    JsxExpressionAttributeValue(expression=JsTemplateExpression() as $s)
  },
  $s <: r"(?s).*\p{L}.*",
  register_diagnostic(span=$s, message="Hard-coded text in a prop: use t()")
}
```

`no-alert-literal.grit`:

```grit
language js

`Alert.alert($args)` where {
  $args <: some JsStringLiteralExpression() as $s where { $s <: r"(?s).*\p{L}.*" },
  register_diagnostic(span=$s, message="Hard-coded Alert text: use t()")
}
```

`no-domain-prose.grit`, scoped with `{ "path": "…", "includes": ["packages/domain/src/**", "!**/*.test.ts"] }`:

```grit
language js

or {
  JsStringLiteralExpression() as $s,
  JsTemplateChunkElement() as $s
} where {
  $s <: r"(?s).*\p{L}+\s+\p{L}+.*",
  register_diagnostic(span=$s, message="Prose in domain: return a code, not text")
}
```

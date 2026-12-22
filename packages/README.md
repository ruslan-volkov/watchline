# Packages

Each package is a deep module: a lot of behaviour behind a small interface. `docs/adr/0006-what-the-mobile-and-web-apps-share.md` says what belongs in each one.

```
packages/<name>/
  package.json      exports only "."
  src/index.ts      the entry point: everything the package makes public
  src/<feature>/    implementation, with its tests beside it
```

## Rules

**Import a package by its name.** Write `import { useTrack } from '@watchline/client'`, never a path into its `src/`. A package's own files import each other by relative path.

**Export by name, and only what a caller uses.** In `client`, list each name in `src/index.ts`; do not write `export *`, which makes every new helper public. Export a function when an app needs it, along with the types in its signature. Query functions and helpers that only the package's own hooks call stay out. `domain` and `i18n` still use `export *`.

**Test through the entry point where you can.** A new test imports `@watchline/<name>` when the behaviour is public. Import the file by relative path to test an internal, rather than exporting it for the test.

**Only tests import fakes.** Name a fake `fakeX.ts` or `xFakes.ts`, so the boundary check recognises it.

**No cycles.** Two files that import each other cannot change alone.

`npm run check:deps` enforces the import, fake and cycle rules (`.dependency-cruiser.cjs`). Review enforces the export and test rules.

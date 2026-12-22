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

**Export by name, and only what a caller uses.** List each name in `src/index.ts`; `export *` makes every new helper public. Export a function when an app or another package needs it, along with the types in its signature. Query functions and helpers that only the package's own code calls stay out.

**Test through the entry point.** A test imports whatever is public from `@watchline/<name>`. To test an internal, import its file by relative path rather than exporting it for the test.

**Only tests import fakes.** Name a fake `fakeX.ts` or `xFakes.ts`, so the boundary check recognises it.

**No cycles.** Two files that import each other cannot change alone.

## What enforces them

`npm run check` runs all of these, and so does CI:

- `check:deps` (`.dependency-cruiser.cjs`): imports by name, fakes and cycles.
- Biome's `noReExportAll`: no `export *`.
- `check:exports` (`scripts/checkExports.ts`): every exported function or constant is imported by its package name somewhere, and no test reaches a public one by relative path.

`check:exports` ignores types, and counts an import from the package's own tests as a use. Whether a name should be public at all is for review.

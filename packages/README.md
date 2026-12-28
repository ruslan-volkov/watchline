# Packages

Each package is a deep module: a lot of behaviour behind a small interface. `docs/adr/0006-what-the-mobile-and-web-apps-share.md` says what belongs in each one.

```
packages/<name>/
  package.json      exports only "."
  src/index.ts      the entry point: everything the package makes public
  src/<feature>/    implementation, with its tests beside it
```

`packages/functions` is the exception: it holds no code and has no `index.ts`. Its `exports` names the few `supabase/functions` files the apps and packages may import, one forwarding file each (`docs/adr/0009-edge-functions-keep-their-own-copies-of-shared-rules.md`).

`npm run check` enforces how packages import, export and test each other. It cannot decide these:

- **What to make public.** Export a function when an app or another package needs it, along with the types in its signature. Query functions and helpers that only the package's own code calls stay out.
- **How to test an internal.** Import its file by relative path. Do not export it for the test: `check:exports` counts only imports from shipped code, not from tests or fakes. A test in another package or app goes through a public function.
- **What to call a fake.** Name it `fakeX.ts` or `xFakes.ts`. The check that keeps fakes out of production code finds them by name.

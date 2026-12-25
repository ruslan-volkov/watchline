# Each check runs at the cheapest stage that catches it

Checks are tiered by what they cost. The pre-commit hook (`lefthook.yml`) runs only what finishes in a second or two on the staged files: Biome, the file-size and comment checks, the typecheck. No tests: they run in CI on every pull request (`ci.yml`, `e2e-web.yml`), which also re-runs the hook's checks on every tracked file, so a commit made with `--no-verify` cannot slip past them. The full Stryker run (`mutation.yml`) runs weekly and by hand, never on a push or a pull request: it takes minutes, and the per-PR CI stays fast. The same workflow runs `npm run test:db:policies`, which removes or opens each RLS policy in turn and fails when no pgTAP test notices. The Maestro suite runs after the merge, on `master` before each mobile build, on a developer's Mac ([ADR 0035](0035-the-mobile-e2e-suite-runs-after-the-merge.md)). The Edge Functions' typecheck (`npm run typecheck:functions`, `deno check` on each `supabase/functions/*/index.ts`) runs in CI only, though it takes about a second: Deno is not an npm dependency, so in the hook it would fail every commit on a machine without Deno, the factory's sandboxes included, and a hook that skipped it there would pass without checking.

The factory's agents commit through the same hook many times a run, so a slow hook costs every agent run as well as every person. The price is that a broken test is found at the pull request rather than the commit, and a drop in the mutation score up to a week late.

## Considered Options

- **Run the unit tests in the hook**: a failure found a step earlier, at the price of a hook people learn to skip.
- **Run mutation testing on every pull request**: a score per change, at the price of minutes on every pull request.

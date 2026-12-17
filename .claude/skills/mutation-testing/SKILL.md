---
name: mutation-testing
description: Running Stryker and reading its mutation report from JSON — list the surviving mutants and locate each one in the source. Use to measure whether the tests catch a change, after `npm run test:mutation`, or when asked which mutants survived.
---

# Running it

`npm run test:mutation` mutates `packages/domain` and the non-React modules of `packages/client`, and writes one report for both. A mutant runs only its own package's tests (`domain` or `client`): a `client` test that reaches into `domain` never covers a `domain` mutant. Stryker's Jest runner takes one flat config, not `projects`, so `jest.stryker.config.js` merges the two packages' projects from the root `jest.config.js` (so `npx jest` and Stryker cannot drift), and `jest.stryker.resolver.js` resolves `@watchline/<name>` to the sandbox's mutated source only from inside `packages/<name>`; anywhere else it goes through the `node_modules` symlink to the unmutated original. The merge keeps each package's own transform for the files under it (the `client` one compiles `.tsx`, the `domain` one does not) and the projects' `testEnvironment`, which must be the same. A test that needs another environment names Stryker's wrapper of it in its docblock, `/** @jest-environment @stryker-mutator/jest-runner/jest-env/jsdom */`, not `jsdom`: Jest loads a docblock environment directly, bypassing the one Stryker installs, so the test reports no coverage and the initial test run fails. `scripts/strykerJestConfig.test.ts` checks both. What is left out (tests, hooks, `.tsx`, test doubles, generated code) is listed in `notMutated` in `stryker.config.mjs`. Its `ignorePatterns` keep the sandbox to the root configs and the mutated packages, plus `supabase/functions/sync-media`: the Catalogue mock in `packages/client` imports its fixtures from there, so leaving it out breaks every run. A full run takes about 25 minutes on four cores, most of it on the static mutants, which run every test.

Scope a run to the files you changed, in seconds:

```bash
npm run test:mutation -- --mutate 'packages/domain/src/watch/today.ts'
```

Incremental mode is on: a run re-tests only the mutants whose code or tests changed and reuses the rest from the cache, so a scoped run's report still lists the other files with their earlier results. For a fresh full measure, delete `reports/stryker-incremental.json` first.

A run fails when the score is below `thresholds.break` in `stryker.config.mjs`. That threshold is a ratchet: 46 is the combined baseline of #140, 51.92%, minus 5 points, rounded down. Raise it by hand as the score rises; never lower it.

CI runs the full suite without the cache every Monday, and on demand with `gh workflow run mutation.yml`, never on a push or a pull request ([ADR 0028](../../../docs/adr/0028-each-check-runs-at-the-cheapest-stage-that-catches-it.md)). The job summary shows the score overall and per package; the `mutation-report` artifact holds the same `reports/mutation/` files this skill reads. Fetch it with `gh run download <run-id> -n mutation-report -D reports/mutation`.

# Reading a mutation report

`npm run test:mutation` writes three files below `reports/`, and `.gitignore` excludes all of them. Read the report, not the cache:

- `reports/mutation/mutation.json` — **the report**: the result of the last run, and the file to query.
- `reports/mutation/mutation.html` — the same data, for a human to open in a browser.
- `reports/stryker-incremental.json` — the incremental **cache**. Same shape, but it carries results merged from earlier runs, so a mutant in it may be stale.

## The survivors

Every run, start here:

```bash
jq -r '.files | to_entries[] | .key as $file | .value.mutants[]
       | select(.status == "Survived" or .status == "NoCoverage")
       | "\($file):\(.location.start.line):\(.location.start.column)  \(.mutatorName)  ->  \(.replacement)"' \
  reports/mutation/mutation.json
```

Each line is one change to the source that the suite stayed green through. `replacement` is the mutated code; `location.start` is where it goes. To see the original, read those lines of the file — or slice the copy the report keeps in `.files[<path>].source`.

## The statuses

`status` decides whether a mutant is your problem:

| Status                                    | Meaning                                                             |
| ----------------------------------------- | ------------------------------------------------------------------- |
| `Survived`                                | A test ran the mutated code and passed. **Act on it.**              |
| `NoCoverage`                              | No test ran the mutated code at all. **Act on it.**                 |
| `Killed`, `Timeout`                       | A test caught the change. `statusReason` holds the failure message. |
| `CompileError`, `RuntimeError`, `Ignored` | Stryker could not test the mutant. Not a signal about your tests.   |

Other fields on a mutant: `id`, `killedBy` (test ids), `coveredBy`, `testsCompleted`. Test ids resolve against `.testFiles`.

## Acting on a survivor

A survivor is a review comment on the **test**, not on the implementation: the behaviour changed and the suite did not notice. For each one, either tighten the test until it fails against `replacement`, or state why that behaviour is unspecified and the mutant is accepted.

Done when every `Survived` and `NoCoverage` mutant in the report is accounted for.

# The mobile e2e suite runs after the merge, and is moving to CI

Until now, a pull request that changed what the e2e build reads waited for a full Maestro run on a developer's Mac before it went ready. That run takes 6 to 8 minutes and takes over the simulator, Docker and the local functions runtime. Someone has to remember to start it, which breaks the flow of shipping. It is also serial: five pull requests mean five runs, one after another. `docs/features.md` shows about half the features have no flow yet, so the suite and its cost will grow.

The target is a GitHub Actions workflow on a macOS runner. Runners are free on this public repository, and each pull request gets its own, so pull requests run their suites in parallel and never wait on each other. A green run is expected before merging by convention, like the rest of CI: no ruleset enforces it, and branches need not be up to date with `master`. The cost is that two pull requests can each pass and still break together. A run on each push to `master` catches that after the merge and opens an issue. A slow run is acceptable, because nobody waits for it.

Whether the suite can run on a hosted runner at all is unproven. Apple Silicon runners have no Docker, so the local stack needs Supabase's experimental native runtime, or an Intel runner with Colima until Intel runners retire. A spike settles this before the workflow is specified.

Until the workflow lands:

- A pull request goes ready without a full run. An agent runs only the flows its change touches, which it finds in `docs/features.md` (`AGENTS.md`).
- The full suite runs on `master` before each EAS `preview` or `production` build (`docs/deployment.md`). This is the moment a break would reach a User, since the app has no EAS Update.
- A pull request that adds a migration still runs the full suite before it goes ready (`database-migrations` skill). A migration changes live data on staging and production as soon as it merges, so it can't be fixed forward like code.
- The `/implement-spec` orchestrator keeps its full run on the integration branch. That run is already a batch, and it fails before the pull request reaches a person.

Once the workflow lands, the local suite only reproduces a flow that failed in CI.

## Considered Options

- **Keep the full local run before ready**: every pull request is known to be green, at the price of a manual, serial run on every change.
- **Run only the flows a change touches, chosen by path**: shorter runs, but a change in `packages/` or a migration can break any flow, and a hand-kept map drifts.
- **A merge queue, or requiring branches to be up to date**: catches breakage between pull requests before the merge, but runs the suites one after another again.
- **A self-hosted runner on the developer's Mac**: fast and has Docker, but GitHub advises against self-hosted runners on public repositories, where a fork's pull request runs code on the machine.

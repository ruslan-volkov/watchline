# The mobile e2e suite runs after the merge, on a developer's Mac

Until now, a pull request that changed what the e2e build reads waited for a full Maestro run on a developer's Mac before it went ready. That run takes 6 to 8 minutes and takes over the simulator, Docker and the local functions runtime. Someone has to remember to start it, which breaks the flow of shipping. It is also serial: five pull requests mean five runs, one after another.

Now the suite runs after the merge:

- A pull request goes ready without a full run. An agent runs only the flows its change touches, which it finds in `docs/features.md` (`AGENTS.md`).
- The full suite runs on `master` before each EAS `preview` or `production` build (`docs/deployment.md`). This is the moment a break would reach a User, since the app has no EAS Update. Two pull requests that pass alone but break together are found here, and fixed forward before the build.
- A pull request that adds a migration still runs the full suite before it goes ready (`database-migrations` skill). A migration changes live data on staging and production as soon as it merges, so it can't be fixed forward like code.
- The `/implement-spec` orchestrator keeps its full run on the integration branch. That run is already a batch, and it fails before the pull request reaches a person.

The suite stays out of CI because a spike (#383) ran it on GitHub's free hosted macOS runners and it was not reliable enough to trust:

- Apple Silicon runners have no Docker. Supabase's native runtime starts the stack there, Edge Functions included, but Colima on an Intel runner never got the stack healthy.
- A run took 52 to 83 minutes, most of it the uncached Release build.
- None of five runs was fully green. Between 2 and 5 of the 10 flows failed per run, each on a different wait the 3-CPU runner was too slow for, and one build timed out Expo's module scan.

A check that takes an hour and goes red on half its runs teaches people to ignore it. Revisit CI when the flows wait for their data instead of relying on Maestro's implicit timeouts, or when a faster runner is worth paying for.

## Considered Options

- **Keep the full local run before ready**: every pull request is known to be green, at the price of a manual, serial run on every change.
- **Run only the flows a change touches, chosen by path**: shorter runs, but a change in `packages/` or a migration can break any flow, and a hand-kept map drifts.
- **Mobile e2e in CI on a free hosted runner**: parallel and unattended, but slow and flaky (#383).
- **A paid larger macOS runner**: likely faster, billed per minute even on a public repository, and the flows' timing flakes are not proven to go away.
- **A self-hosted runner on the developer's Mac**: fast and has Docker, but GitHub advises against self-hosted runners on public repositories, where a fork's pull request runs code on the machine.

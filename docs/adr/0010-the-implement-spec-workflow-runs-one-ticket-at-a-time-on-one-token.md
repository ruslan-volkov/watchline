# The implement-spec workflow runs one ticket at a time, on one token

`.github/workflows/agent-implement-spec.yml` builds a spec's tickets unattended. Five choices in it look arbitrary without their reasons:

- **One run at a time, never cancelled.** The queue of tickets is shared state: two runs at once would pick the same frontier ticket and build it twice, and a cron tick that cancelled a run would kill a build halfway through. Label runs that cannot do anything get a throwaway concurrency group, because a group holds one waiting run and a newcomer replaces it: left in the group, they could bump the chain's next run out of the queue.
- **A failed ticket is parked, and the chain moves on.** The implement job labels a ticket it could not finish `agent:blocked` and leaves it open, so a failure neither drains silently out of the queue nor is retried forever. The chain dispatches the next run after a failure too, and survey skips the parked ticket, so the queue keeps moving past it.
- **A spec with no tickets is cut by an agent, unapproved.** `/to-tickets` has a person approve the cut, and that stays the careful path. Labelling a spec without it hands the cut to the decompose agent, as in the course repo the workflow comes from, for the times a quick start is worth more than reviewing the breakdown. The cut is still checked before anything builds on it: a ticket waits for its blockers' pull requests, which a person merges. Decompose publishes sub-issues with native "blocked by" links, not the course's `spec:<n>` labels and `Position:` lines, so both paths feed one queue.
- **The clock ticks at :17.** GitHub schedules are best-effort, and the top of the hour is the most congested slot.
- **One PAT, `FACTORY_PAT`, for every GitHub call.** Two hops need a PAT: opening the draft PR, which the built-in GITHUB_TOKEN may not do by default, and applying `agent:review`, which with GITHUB_TOKEN lands but starts no workflow, so the reviewer never wakes. Once a PAT has to be there, one token for the whole factory is easier to reason about than two. GITHUB_TOKEN is kept for the checkout alone. The cost is that the PAT needs Actions: write for the self-dispatch, which GITHUB_TOKEN could have done. Every other agent workflow uses the same token the same way, for the same two hops: `agent:implement` from explore and `agent:review` from implement start no workflow when GITHUB_TOKEN applies them. Where the token may and may not go is [ADR 0026](0026-factory-agents-hold-no-token-and-only-collaborators-reach-them.md); its permissions are in [`docs/agent-factory.md`](../agent-factory.md).

## A spec's branch reaches master with a merge commit

The local `/implement-spec` skill builds a spec's tickets on one integration branch, `spec/<n>`, and so does the workflow for a spec labelled `agent:implement-spec-one-pr`, on `agent/spec-<n>`. That pull request merges to master with a merge commit, not a squash. Each ticket is its own commits plus one `Merge #<ticket>` commit, so `git blame` and `git bisect` point at the ticket that made a change, while `git log --first-parent master` still reads as one line per spec. To keep that history readable, a ticket branch catches up by rebasing onto the integration branch, never by merging the integration branch into itself. Other pull requests, one change each, are still squashed.

## Considered Options

- **Squash a spec's pull request too**: a one-commit-per-spec master, at the price of losing which ticket made each change.
- **Merge the integration branch into a ticket branch to catch up**: no rewritten commits, at the price of a `Merge branch 'spec/<n>' into ticket/<n>` commit on master for every catch-up.

- **GITHUB_TOKEN wherever it is allowed, the PAT only for the PR and the label**: a smaller PAT, at the price of two tokens to track per step.
- **Stop the chain on a failed ticket**: a failure would halt the whole spec until a person looked, even when other tickets could be built.

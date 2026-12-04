# The implement-spec workflow runs one ticket at a time, on one token

`.github/workflows/agent-implement-spec.yml` builds a spec's tickets unattended. Four choices in it look arbitrary without their reasons:

- **One run at a time, never cancelled.** The queue of tickets is shared state: two runs at once would pick the same frontier ticket and build it twice, and a cron tick that cancelled a run would kill a build halfway through. Label runs that cannot do anything get a throwaway concurrency group, because a group holds one waiting run and a newcomer replaces it: left in the group, they could bump the chain's next run out of the queue.
- **A failed ticket is parked, and the chain moves on.** The implement job labels a ticket it could not finish `agent:blocked` and leaves it open, so a failure neither drains silently out of the queue nor is retried forever. The chain dispatches the next run after a failure too, and survey skips the parked ticket, so the queue keeps moving past it.
- **The clock ticks at :17.** GitHub schedules are best-effort, and the top of the hour is the most congested slot.
- **One PAT, `FACTORY_PAT`, for every GitHub call.** Two hops need a PAT: opening the draft PR, which the built-in GITHUB_TOKEN may not do by default, and applying `agent:review`, which with GITHUB_TOKEN lands but starts no workflow, so the reviewer never wakes. Once a PAT has to be there, one token for the whole factory is easier to reason about than two. GITHUB_TOKEN is kept for the checkout alone. The cost is that the PAT needs Actions: write for the self-dispatch, which GITHUB_TOKEN could have done.

## Considered Options

- **GITHUB_TOKEN wherever it is allowed, the PAT only for the PR and the label**: a smaller PAT, at the price of two tokens to track per step.
- **Stop the chain on a failed ticket**: a failure would halt the whole spec until a person looked, even when other tickets could be built.

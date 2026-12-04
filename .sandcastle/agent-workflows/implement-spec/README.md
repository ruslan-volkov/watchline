# Agent — Implement A Spec

How `.github/workflows/agent-implement-spec.yml` works, and why it is built this way. The build agent it runs is `build.ts` in this folder, with its prompt in `build-prompt.md`.

## The whole factory, in one file

Everything before this ran once, on one ticket, because a person put a label on it. This one takes a _spec_ that has already been cut into tickets, and works through those tickets on its own until none is left to build — and if nobody ever labels anything, a clock starts it anyway.

Two halves, done by two different hands. Keep them apart in your head while you read:

- **Cutting — a person, once per spec.** Someone runs the repo's `/to-tickets` skill on the spec issue. It proposes the tickets, the person reviews and approves the breakdown, and it publishes them as the spec's GitHub sub-issues, ordered by GitHub's native "blocked by" dependencies. This workflow never writes a ticket. It only reads the ones a person approved.
- **Building — this workflow, once per ticket.** Take the frontier ticket — the lowest-numbered open sub-issue whose blockers are all closed (merged) — build it, open a draft PR, then start this workflow again. Finishing one ticket is what triggers the next. That is the chain, and it is four lines at the bottom of the workflow.

## The shape, as a picture

```
  /to-tickets (a person) ──► sub-issues + "blocked by" links on the spec

  label / cron / self-dispatch
            │
            ▼
       ┌─────────┐   no sub-issues: stop, ask for /to-tickets
       │ survey  ├──────────────────────────────────────────►
       └────┬────┘
            │ a frontier ticket
            ▼
       ┌───────────┐
       │ implement │ ──► draft PR ──► agent:review
       └─────┬─────┘
             ▼
       ┌───────────────────────────────────────────────┐
       │ chain: gh workflow run (this file, again)     │
       └───────────────────────────────────────────────┘
```

`survey` runs every time and decides whether this run builds anything. The workflow has no memory between runs; the issues on GitHub are the state. That is the trick — the issues are the program counter.

## What it is pointed at

A Watchline spec issue, as `/to-spec` writes it, whose tickets `/to-tickets` has published as its sub-issues. The build agent works each ticket test-first with the tdd skill (and database-migrations when the schema changes), and runs the AGENTS.md checks before every commit. Its prompt sits next to its script in `.sandcastle/agent-workflows/implement-spec/`.

Label a spec that has no sub-issues yet and the run stops with a notice asking you to run `/to-tickets` on it. It does not cut the spec itself.

## When a ticket counts as done

When its pull request MERGES, not when it opens. Every ticket builds on a fresh branch off the default branch, so a ticket that depends on another needs that one's code merged first. The PR says `Closes #<ticket>`, so the merge closes the ticket; until then it carries `agent:pr-open` and stays out of the frontier. The chain therefore builds every ticket it can, then stops with the rest waiting on a merge — and the next hourly cron tick after you merge picks the queue up again.

## What it needs

- `secrets.CLAUDE_CODE_OAUTH_TOKEN` — the agent's auth token. The build agent is a Sandcastle script in `.sandcastle/agent-workflows/implement-spec/`.
- `secrets.FACTORY_PAT` — a fine-grained PAT on this repository with Issues, Pull requests, Contents, Workflows and Actions, all read/write. Every step that talks to GitHub uses it, and only those steps: no agent step, and no step that runs code an agent wrote, has it in its environment.

  That keeps it out of the agent's way, not out of its reach: the agent shares a machine with the later PAT steps, unsandboxed. The real defence is who can reach the agent at all — collaborator-only issues and comments, and labels only a collaborator can apply.

  Why one token for everything? Simplicity, and because two hops need it anyway. The draft PR: by default the built-in GITHUB_TOKEN may not open one. The `agent:review` label: one applied with the built-in token lands, and starts no workflow, so the reviewer would never wake. Once a PAT has to be in the room, every other call may as well be the same PAT.
- `secrets.GITHUB_TOKEN` — supplied by Actions, and used for the checkout and nothing else. `permissions:` shrinks it to match.
- The `agent:implement-spec` label. A fresh clone of this repository does not have it, and no workflow can create the label that starts it. Create it once (the cron and the button need no label):

  ```sh
  gh label create "agent:implement-spec" --color 5319E7 \
    --description "Work this spec through the implement-spec queue"
  ```

## The clock

Once an hour the `schedule` trigger looks at the spec's tickets and moves them on one ticket, whether or not anyone asked. This is the trigger that makes the factory a thing that runs rather than a thing you run: the queue drains overnight and you read pull requests in the morning. It is also what restarts a chain that stopped to wait for a merge (see [When a ticket counts as done](#when-a-ticket-counts-as-done)). With no spec labelled, a tick is one `gh` call in a job that exits in seconds.

Two honest caveats, because they will bite you on the day:

- GitHub schedules are best-effort. A cron on a busy hour can land several minutes late, and the top of the hour is the worst slot there is — hence :17, not :00. Do not stand in front of a camera waiting for it.
- GitHub disables scheduled workflows in a repository with no commits for sixty days, and emails the owner. A quiet repo stops on its own.

## One run at a time

One run of this workflow at a time, repo-wide, and never cancelled. The queue is shared state: two runs at once would both pick the same frontier ticket and build it twice. `cancel-in-progress: false` matters just as much — a cron tick must not kill a build that is halfway through.

Only the runs that can do something join that group. Every label on every issue starts this workflow, and the factory's own labels do too now that FACTORY_PAT applies them (`agent:in-progress` when it claims a ticket, `agent:blocked` when it parks one). A group holds one running run and one waiting run, and a newcomer replaces the one waiting — so those label runs, left in the group, could bump the chain's next run out of the queue. Every other label gets a throwaway group of its own, and is skipped for free.

## The survey job

Reads the spec's tickets and decides what this run is. No agent, no checkout — just `gh` and `jq`, so it is cheap enough to run every hour forever.

Its tickets are the spec's sub-issues, each with its labels and the issues it is blocked by, in one GraphQL call. `/to-tickets` wrote them; this workflow never does. GitHub allows at most 100 sub-issues per issue, so one page of 100 is all of them. A ticket's blockers count as cleared only when every one of them is closed — compared against `totalCount`, so a blocker beyond the first page still holds the ticket back. A blocker may live outside this spec; it must be closed all the same.

The frontier: open tickets whose blockers are all closed. A ticket closes when its pull request merges (`Closes #n`), so closed means merged. The lowest issue number goes first.

`agent:blocked` is the label the implement job puts on a ticket it could not finish. Such a ticket stays OPEN on purpose — a failure must not drain silently out of the queue — so without this filter every cron tick picks the same broken ticket, forever. Parked means out of the frontier until a person takes the label off.

`agent:pr-open` is the label it puts on a ticket it built. That ticket stays open until its pull request merges, and is not built again in the meantime.

## The implement job

Identical in spirit to `agent-implement.yml`, with one difference that makes it a queue rather than a one-off: it labels the ticket it built `agent:pr-open`, which takes it out of the next run's frontier. Its pull request closes it on merge, and that is what makes the tickets depending on it buildable.

Like `agent-implement.yml`, every run pushes to a branch of its own: the run id is in the name. A parked ticket that a person puts back in the queue is built on a new branch, not pushed onto the one the failed run left.

Handing the pull request to the reviewer is the other hop that made FACTORY_PAT necessary, and the line the whole chain ends on. `agent-review.yml` triggers on `pull_request: [labeled]`, and a label applied with the built-in token does not fire a workflow — GitHub suppresses that so a workflow cannot trigger itself. With GITHUB_TOKEN the label lands, the run goes green, and the reviewer never wakes: the last link in the chain breaks and says nothing.

## The chain

This is the loop. Four lines of `gh` at the end of a run, starting the same workflow again — which surveys the queue afresh, finds the next frontier ticket, and builds that one. Nothing schedules the queue and nothing holds it in memory. Each run ends by asking for the next.

It runs after `implement`, to take the next ticket.

It stops when `survey` reports `drained`, `no-tickets` or `no-spec` — that is, when a run looks at the spec and finds nothing to build. The chain has no counter and no limit, so an empty queue is genuinely the only brake on it. That is worth sitting with before you point this at your own repository.

It re-dispatches after a _failed_ ticket too, and that is deliberate: the implement job parks a ticket it could not finish with `agent:blocked`, and `survey` skips a parked ticket, so the next run moves on to a different one instead of rebuilding the failure. Without that filter its `always()` would be an infinite retry of the same broken ticket, with a cron on top of it.

It uses FACTORY_PAT, like every other call in the workflow — for simplicity, not because this hop needs it. `workflow_dispatch` is the one event the built-in GITHUB_TOKEN _is_ allowed to start (with `actions: write`); it is labels and pushes it cannot. One token for the whole factory is easier to reason about than two, and the draft PR and the `agent:review` label need the PAT anyway. The cost: the PAT needs Actions: write for this line.

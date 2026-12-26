# Agent — Implement A Spec

How `.github/workflows/agent-implement-spec.yml` works. The build agent it runs is `build.ts` in this folder, with its prompt in `build-prompt.md`. The decompose agent it runs is in `../decompose/`. Everything is in the one workflow file, as in the course. Why it is built this way: [ADR 0010](../../../docs/adr/0010-the-implement-spec-workflow-runs-one-ticket-at-a-time-on-one-token.md).

## Cutting and building

The workflow takes a _spec_, cuts it into tickets if nobody has yet, and works through those tickets on its own until none is left to build. Two loops, as in the course repo it comes from:

- **Loop one, cutting — once per spec, by a person or by the decompose agent.** Either someone runs the repo's `/to-tickets` skill on the spec issue, reviews the breakdown it proposes and publishes it, or they label the spec without doing that, and survey finds no tickets and runs the `decompose` job. Its agent cuts the spec the way `/to-tickets` does, with no one to approve the breakdown, and its publish job (no agent) creates the tickets. Both paths end the same way: the spec's GitHub sub-issues, ordered by GitHub's native "blocked by" dependencies.
- **Loop two, building — this workflow, once per ticket.** Take the frontier ticket — the lowest-numbered open sub-issue whose blockers are all closed (merged) — build it, open a draft PR, then start this workflow again. Finishing one ticket is what triggers the next: the chain.

```
  /to-tickets (a person) ──► sub-issues + "blocked by" links on the spec

  label / cron / self-dispatch
            │
            ▼
       ┌─────────┐   no sub-issues    ┌───────────┐
       │ survey  ├───────────────────►│ decompose │──┐
       └────┬────┘                    └───────────┘  │
            │ a frontier ticket                      │
            ▼                                        │
       ┌───────────┐                                 │
       │ implement │ ──► draft PR ──► agent:review   │
       └─────┬─────┘                                 │
             ▼                                       ▼
       ┌───────────────────────────────────────────────┐
       │ chain: gh workflow run (this file, again)     │
       └───────────────────────────────────────────────┘
```

`survey` runs every time and decides whether this run builds anything. The workflow has no memory between runs; the issues on GitHub are the state.

A failed cut labels the spec `agent:blocked`, and survey then stops on it with a notice instead of cutting it again every hour. Take the label off to retry, or run `/to-tickets` on it yourself.

## One PR per ticket, or one PR for the spec

The label you put on the spec picks how the tickets ship:

| Label                         | Each ticket                                                                                                                   | The spec                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `agent:implement-spec`        | A draft PR off the default branch, reviewed by `agent-review.yml`. You merge it, and that closes the ticket.                  | No PR of its own. Survey closes it once every ticket is closed as completed; a ticket closed as not planned leaves it open for you to decide.                                                                                                                                                                                                                                                                                   |
| `agent:implement-spec-one-pr` | Built on `agent/spec-<n>` and merged into it with a `Merge #<ticket>: <title>` commit, then closed. Nobody merges it by hand. | One draft PR, `agent/spec-<n>` → default branch, opened with the first ticket so CI runs on every merge. Each ticket's agent rewrites its body for the spec so far, in the `pr` skill's structure. Once every ticket is closed, survey hands it to the reviewer, which marks it ready. Merge it with a merge commit ([ADR 0010](../../../docs/adr/0010-the-implement-spec-workflow-runs-one-ticket-at-a-time-on-one-token.md)). |

The first is the course's design. The second is Ostensibly's, for specs where you would rather read the whole thing once than merge every ticket: the chain never waits for you, and each ticket builds on the ones before it.

## When a ticket counts as done

With `agent:implement-spec`: when its pull request MERGES, not when it opens. Every ticket builds on a fresh branch off the default branch, so a ticket that depends on another needs that one's code merged first. The PR says `Closes #<ticket>`, so the merge closes the ticket; until then it carries `agent:pr-open` and stays out of the frontier. The chain therefore builds every ticket it can, then stops with the rest waiting on a merge — and the next hourly cron tick after you merge picks the queue up again.

While it waits, one comment on the spec says on what: each pull request to merge, each parked ticket, and each ticket with the tickets it waits on. Survey updates that comment in place every tick and deletes it once the chain moves again, so a spec with that comment is not finished, whatever its PRs say.

## What it needs

- `secrets.CLAUDE_CODE_OAUTH_TOKEN` — the agent's auth token.
- `secrets.FACTORY_PAT` — a fine-grained PAT on this repository with Issues, Pull requests, Contents, Workflows and Actions, all read/write. Every step that talks to GitHub uses it, and only those steps: no agent step, and no step that runs code an agent wrote, has it in its environment.

  That keeps it out of the agent's way, not out of its reach: the agent shares a machine with the later PAT steps, unsandboxed. The real defence is who can reach the agent at all — collaborator-only issues and comments, and labels only a collaborator can apply.
- `secrets.GITHUB_TOKEN` — supplied by Actions, and used for the checkout and nothing else. `permissions:` shrinks it to match.
- The `agent:implement-spec` label. A fresh clone of this repository does not have it, and no workflow can create the label that starts it. Create it once (the cron and the button need no label):

  ```sh
  gh label create "agent:implement-spec" --color 5319E7 \
    --description "Work this spec through the implement-spec queue"
  gh label create "agent:implement-spec-one-pr" --color 5319E7 \
    --description "Work this spec through the queue, as one PR for the spec"
  ```

## The clock

Once an hour the `schedule` trigger looks at the spec's tickets and moves them on one ticket, whether or not anyone asked. It is also what restarts a chain that stopped to wait for a merge (see [When a ticket counts as done](#when-a-ticket-counts-as-done)). With no spec labelled, a tick is one `gh` call in a job that exits in seconds.

GitHub disables scheduled workflows in a repository with no commits for sixty days, and emails the owner. A quiet repo stops on its own.

## The survey job

Reads the spec's tickets and decides what this run is. No agent, no checkout — just `gh` and `jq`.

Its tickets are the spec's sub-issues, each with its labels and the issues it is blocked by, in one GraphQL call. GitHub allows at most 100 sub-issues per issue, so one page of 100 is all of them. A ticket's blockers count as cleared only when every one of them is closed — compared against `totalCount`, so a blocker beyond the first page still holds the ticket back. A blocker may live outside this spec; it must be closed all the same.

The frontier: open tickets whose blockers are all closed, minus those labelled `agent:blocked` (parked after a failed build, until a person takes the label off) or `agent:pr-open` (built, waiting for its pull request to merge). The lowest issue number goes first.

## The implement job

Like `agent-implement.yml`, with one difference that makes it a queue rather than a one-off: it labels the ticket it built `agent:pr-open`, which takes it out of the next run's frontier. Its pull request closes it on merge, and that is what makes the tickets depending on it buildable. With `agent:implement-spec-one-pr` it instead merges the ticket into the spec branch and closes it at once, since the next ticket builds on that branch.

Every run pushes to a branch of its own: the run id is in the name. A parked ticket that a person puts back in the queue is built on a new branch, not pushed onto the one the failed run left.

Its last step labels the pull request `agent:review`, which wakes `agent-review.yml` (`pull_request: [labeled]`).

## The chain

Four lines of `gh` at the end of a run, starting the same workflow again — which surveys the queue afresh, finds the next frontier ticket, and builds that one. It runs after `implement`, whether the ticket was built or parked, and after a successful `decompose`.

It stops when `survey` reports `drained`, `no-tickets` or `no-spec`. The chain has no counter and no limit, so an empty queue is the only brake on it.

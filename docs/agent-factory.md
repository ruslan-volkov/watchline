# The agent factory

The workflows that hand issues and pull requests to Claude Code agents, and what a repository needs before they can run. Set it up once; nothing here changes per run. Why they are built this way: [ADR 0010](adr/0010-the-implement-spec-workflow-runs-one-ticket-at-a-time-on-one-token.md) (one token, the implement-spec queue), [ADR 0016](adr/0016-decisions-made-in-review-threads-are-recorded-on-the-ticket.md) (review threads), [ADR 0026](adr/0026-factory-agents-hold-no-token-and-only-collaborators-reach-them.md) (security) and [ADR 0027](adr/0027-the-factory-hands-work-on-by-itself-and-a-person-merges.md) (hand-offs).

| Workflow                     | Started by                                                    | It                                                                                                                             |
| ---------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `agent-explore.yml`          | `agent:explore` on an issue                                   | explores every labelled issue as one batch, comments its findings, hands easy ones to implement                                |
| `agent-implement.yml`        | `agent:implement` on an issue                                 | builds the ticket and opens a draft pull request, labelled `agent:review`                                                      |
| `agent-implement-spec.yml`   | `agent:implement-spec` or `agent:implement-spec-one-pr`, cron | cuts a spec into tickets and builds them one at a time (its [README](../.sandcastle/agent-workflows/implement-spec/README.md)) |
| `agent-review.yml`           | `agent:review` on a pull request                              | reviews it, commits its fixes, posts a verdict and marks it ready once CI is green                                             |
| `agent-address-comments.yml` | `agent:address-comments` on a pull request                    | carries out the replies a person gave to review comments                                                                       |

Each agent's script and prompt are in `.sandcastle/agent-workflows/<name>/`. Only a collaborator can start a run, and pull requests from forks are never reviewed or addressed.

## When a reviewed pull request stays a draft

`agent-review.yml` runs CI's checks on its own commits before it pushes them, with at most two repairs, then waits for every workflow on the pushed commit and re-runs a failed one once. When that commit is not green, the pull request stays a draft with `agent:blocked`, and the end of the verdict comment says which check failed, with its link. Fix or re-run what is wrong, then add `agent:review` again. After a flaky test that passed on a re-run by hand, you can also mark it ready yourself and take `agent:blocked` off.

- "CI never started": `ci.yml` runs only on a pull request into `master`, and GitHub starts nothing on one with a merge conflict.
- The limits (5 minutes for CI to start, 25 in all) are in `.sandcastle/agent-workflows/review/ci-gate.ts`.
- A check added to `ci.yml` as a `run:` step is picked up by itself. One that needs a new setup action needs it in `agent-review.yml` too, and a unit test fails until it has it.

## Secrets

Set as repository secrets (`gh secret set <name>`):

- `CLAUDE_CODE_OAUTH_TOKEN`: the agent's sign-in, a Claude subscription token made with `claude setup-token`. To bill the API instead, pass `ANTHROPIC_API_KEY` in `claudeAgent()` (`.sandcastle/agent-workflows/shared/common.ts`) and in each workflow's agent step.
- `FACTORY_PAT`: a fine-grained personal access token for this repository only, from an account with write access, with these repository permissions, all **Read and write**:
  - Issues
  - Pull requests
  - Contents
  - Workflows (a push that touches `.github/workflows/`)
  - Actions (implement-spec starts its own next run; review reads CI's runs and re-runs a failed one)

  Every GitHub call the factory makes uses it, so every comment it posts appears under that account's name. When it expires every agent run fails at its first `gh` call: make a new one with the same permissions and set the secret again.

`GITHUB_TOKEN` is supplied by Actions and used only for the checkout.

## Labels

A fresh clone has none of the labels that start a workflow, and no workflow can create the label that starts it. Create them once:

```sh
gh label create "agent:explore" --color 5319E7 \
  --description "The factory explores this ticket"
gh label create "agent:implement" --color 5319E7 \
  --description "Hand this issue to the implementer agent"
gh label create "agent:implement-spec" --color 5319E7 \
  --description "Work this spec through the implement-spec queue"
gh label create "agent:implement-spec-one-pr" --color 5319E7 \
  --description "Work this spec through the queue, as one PR for the spec"
gh label create "agent:review" --color 5319E7 \
  --description "Ask the review workflow to read this pull request"
gh label create "agent:address-comments" --color 5319E7 \
  --description "Ask an agent to carry out the replies to review comments"
```

The workflows create by themselves the labels that only they set (`agent:in-progress`, `agent:blocked`, `agent:pr-open`, `needs-a-human`) the first time they need them.

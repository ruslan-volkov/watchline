---
name: delete-comment
description: Triage the code comments in a path, delete them, move their decisions into ADRs and file issues for the hacks they excuse, then lower the comment ratchet.
disable-model-invocation: true
argument-hint: "[paths, default: every file the ratchet counts]"
---

# Delete comments

The code carries no comments: a name says what, an ADR says why, an issue says what is still wrong. `scripts/checkComments.ts` counts the comments in each file and holds that count to `scripts/comments-baseline.json`, a **ratchet**: a count may only go down. This skill turns it down.

## 1. List

```bash
npx tsx scripts/checkComments.ts --list <paths>
```

prints every counted comment as `path:line` followed by its text. With no paths it lists every file in the baseline. What the check counts and skips (directives such as `biome-ignore` and `@ts-expect-error`, migrations, generated files) is set in `scripts/comments.ts`.

More than about 150 comments: split the list by directory and give each part to a subagent with this file. Each subagent classifies and deletes, writes no ADR and files no issue, and reports back every **Excuse** and **Decision Record** with its `path:line` and full text. You write the ADRs and issues in steps 3 and 4, so numbers don't collide and one decision spread over several files becomes one ADR.

## 2. Classify and delete

Read each comment with the code around it, and give it exactly one verdict:

- **Tautology**: says what the code already says. Delete it. When the comment says something the code doesn't, but a name could say it, rename or extract so the code does, and then delete it. Keep such a change a pure rename or extract.
- **Stale**: describes code, a ticket, a library behaviour or a plan that is no longer true. Check before you call it stale: `git log -S`, the issue, the code it names. Delete it.
- **Excuse**: lets a hack stand: `TODO`, "for now", "workaround", "temporary", "until X", "we should", "hack", "can't because". Delete it, and note the hack for step 4.
- **Decision Record**: an important, non-obvious _why_ that no name can carry. It covers a constraint, a trade-off, or a rejected option that someone would otherwise "fix". Delete it, and note the decision for step 3.
- **Keep**: a why that is real but local to the line, one no name can carry and too small for an ADR (an ADR has to be hard to reverse, surprising, and a real trade-off: see `.claude/skills/domain-modeling/ADR-FORMAT.md`). Leave it. The ratchet carries it, and the next run looks at it again.

`.github/workflows/` is outside the ratchet, and its comments follow the table in `CODING_STANDARDS.md` ("The code carries no comments"): a guard on one line stays there, a header essay becomes an ADR or a setup doc plus one pointer line. Clean them only when the user asks.

A test's comment follows the same rules. A test that needs one to be understood needs a better name.

Each deletion leaves the file as if the comment never existed: no blank line in its place, and no `{}` left in JSX.

Done when every listed comment has a verdict and every comment not kept is gone.

## 3. Decision Records into ADRs

Read `docs/adr/` first. When a decision extends an ADR that's already there, add it to that ADR. Otherwise group the decisions that share one reason into a new ADR, numbered after the highest one, in the format and voice of the existing ADRs and in the vocabulary of `GLOSSARY.md`. When a decision is a rule that every change has to follow, put it in `CODING_STANDARDS.md` or the relevant skill instead.

Done when every Decision Record from step 2 is in an ADR or a standard, and the PR names which.

## 4. Excuses into issues

File one GitHub issue per hack (see `docs/agents/issue-tracker.md`): what the code does, where, why that is a hack, and what fixing it means. Put the deleted comment in the body as a quote. Search open issues first: a hack that already has an issue gets a comment there, not a second issue.

Done when every Excuse from step 2 has an issue number.

## 5. Lower the ratchet and check

```bash
npx tsx scripts/checkComments.ts --update
```

lowers each file's count to what it now holds. It never raises one. Then run the verification checks in `AGENTS.md`.

Report: comments deleted per verdict, comments kept and why, the ADRs written, the issues filed, and the lines removed (`git diff --shortstat`).

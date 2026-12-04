---
name: implement-spec
description: "Implement the result of /to-spec and /to-tickets in code."
disable-model-invocation: true
---

You have been provided a spec. This spec should have tickets associated with it, describing how to implement the spec.

The issue tracker should have been provided to you. If not, tell the user to run `/setup-matt-pocock-skills`.

The goal is the entire spec implemented on a single **integration branch**, with every ticket resolved the way the issue tracker closes work.

The tickets are not a list of steps. They are a **task graph** with blocking relationships between them. This means there is always a **frontier** of tickets which are ready to be grabbed.

Start every subagent with a fresh context window.

Communication to and from subagents should be sparse. Communicate primarily through **context pointers**: to the spec, tickets, research notes, and previous commits. Don't duplicate information already available via pointers.

**Implementer subagents** should be run in the background where possible for maximum concurrency.

## Steps

1. Read the spec and tickets to understand the task graph.

2. (optional) Use an **exploration subagent** to conduct any exploration required by the tickets - relevant codebase files or external documentation. Ensure the exploration subagent can save files - it should save its markdown notes in a directory outside the repo, accessible by all future subagents. This lets **implementer subagents** focus on implementation rather than exploration.

3. Create the integration branch. If the issue tracker closes work through PRs, or the user asks for one, open a draft PR after the first merge in step 5 (a branch with no commits ahead of main can't open one), marked as closing the spec and tickets.

4. Use a fresh **implementer subagent** for each ticket, each in its own worktree on its own branch. Each implementer subagent:
   - confirms its worktree is based on the integration branch before starting, and resets onto it if not;
   - calls the Skill tool with `tdd` to build the ticket;
   - rebases its branch onto the integration branch tip before reporting done (`git rebase <integration branch>`), never merging the integration branch into its own

5. Once an **implementer subagent** completes, merge its work to the integration branch with a **merger subagent**, as a merge commit: `git merge --no-ff <ticket branch> -m "Merge #<ticket>: <ticket title>"`. If the branch no longer applies cleanly, rebase it onto the integration branch tip first. Never rebase the integration branch itself: if the default branch moves during the spec, merge the default branch into the integration branch.

6. If this changes the **frontier** of available tickets, kick off more **implementer subagents** to work on the new tickets. This allows for maximum concurrency.

7. Once all tickets are complete, call the Skill tool with `code-review` on the integration branch. Fix all issues raised by the code review in a single fresh **implementer subagent**.

8. Once the code-review fixes merge, run `npm run test:e2e` on the integration branch. When flows fail, hand them to a fresh **implementer subagent** with the failing flow paths and the Maestro output; it checks its fix with `npm run test:e2e -- <flow paths>`. After each fix merges, run the whole suite again. Done when one full run passes on the integration branch tip.

9. If a draft PR exists, mark it ready for review. It merges to the default branch with a merge commit, never a squash (see `docs/adr/0010-the-implement-spec-workflow-runs-one-ticket-at-a-time-on-one-token.md`). Otherwise, resolve each ticket the way the issue tracker closes work, and report the integration branch.

10. Clean up all **implementer subagent** worktrees.

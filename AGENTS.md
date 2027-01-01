# Expo

APIs change between Expo SDKs. Before writing Expo code, read the SDK major from the `expo` version in `package.json` and use the docs for that version: `https://docs.expo.dev/versions/v<major>.0.0/`.

## Grammar

When reporting information to me, be extremely concise and sacrifice grammar for the sake of concision.

## Worktrees

Several sessions work on this repo at once, and the main checkout may hold another one's unfinished work. Before your first edit there, run `git fetch origin master`, create a worktree in `.claude/worktrees/` on a new branch from `origin/master`, and make every edit in it. Stay on the current branch only when the person asks for that, or when your session already has its own worktree.

After you merge a pull request the person asked you to merge, remove your own worktree and that pull request's local branch without asking. Leave the main checkout and other sessions' worktrees and branches as they are; GitHub deletes the remote branch. Ask first only if the worktree has:

- uncommitted or untracked files
- commits that are not in the pull request's final head (`gh pr view <number> --json headRefOid`)
- ignored files that exist only there, such as an `.env` (installs and build output don't count): `git worktree remove` deletes them without a warning

Run the removal with `git -C <main checkout>`, as your shell may be inside the worktree. `git branch -d` can refuse after a squash merge: use `-D` once the commit check passes.

## Module design

Before code that adds or changes a module's interface, trace what the change touches, sketch two shapes using `codebase-design`, and pick one.

## Visual changes

When a person asks for a change to how something looks (a screen, a layout, a size, where something sits), show it before building it: a quick sketch in the chat, with two or three options when there is a real choice. Build once they say which one is right. Use the `prototype` skill only when a sketch can't answer the question.

A run with nobody to answer (started by a label or a schedule) builds what the ticket says, and names any visual choice it had to make at the top of the pull request.

## Verification checks

Do these checks in this order before you report a code change as complete:

1. `npx jest <path>` for each test file you changed
2. `npm run typecheck`
3. `npm run check` (Biome lint and format, then the workspace boundaries with dependency-cruiser)
4. `npm run test:e2e -- <flow paths>` (Maestro), only when your change touches a screen or an `apps/mobile/.maestro/` flow: run the flows that cover what you changed, found in `docs/features.md`. In an `/implement-spec` ticket, skip it and list those flows in your summary: the orchestrator runs the full suite once on the integration branch.

A pull request goes ready without a full `npm run test:e2e`: the full suite runs on `master` before each mobile build (ADR 0035). A pull request that adds a migration is the exception, in the `database-migrations` skill.

A pull request that changes what a screen looks like also gets before/after screenshots, posted on it with the `screenshots` skill, before it is marked ready.

## pstack

The pstack plugin is on in `.claude/settings.json`: `/pstack:poteto-mode` and its playbooks. Where one of its rules differs from this repo's, this repo's wins:

- **Pull request body:** the `pr` skill, not the playbook's headings.
- **Pull request title and commit subject:** a plain sentence that says what changes for the user or the reader. No `type(scope):` prefix.
- **Follow-up work:** a spec's tickets go onto its `agent/spec-<n>` branch, as `/implement-spec` does. Don't stack pull requests on each other.
- **Draft or ready:** a pull request that changes what a screen looks like stays a draft until its screenshots are posted.
- **Worktrees and checks:** the two sections of this file.
- **A skill that exists both in `.claude/skills/` and in the plugin:** use the one in `.claude/skills/`. See its README for why both exist.

## Packages

Packages are deep modules: read `packages/README.md` before you add a package, import one, or export something new from one.

## Agent skills

### Issue tracker

Issues and specs live in GitHub Issues on `ruslan-volkov/watchline`, managed with the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

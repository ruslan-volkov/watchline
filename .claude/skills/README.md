# Agent skills

Project skills for Claude Code. Every session in this repo (worktrees and cloud included) loads them from here.

## Origin

Copied from [mattpocock/skills](https://github.com/mattpocock/skills) at commit `6f7f7831a625f040a8e06a0e7954826b87ce775a` (2026-11-25), MIT licensed: see `LICENSE-mattpocock-skills`. Folders are copied as-is, including their `agents/` files, so they can be diffed against upstream.

| Skill | Upstream path | Changed here |
| --- | --- | --- |
| code-review | `skills/engineering/code-review` | no |
| codebase-design | `skills/engineering/codebase-design` | no (dependency of improve-codebase-architecture, tdd, setup-ts-deep-modules) |
| domain-modeling | `skills/engineering/domain-modeling` | no |
| grill-me | `skills/productivity/grill-me` | no |
| grill-with-docs | `skills/engineering/grill-with-docs` | no |
| grilling | `skills/productivity/grilling` | no |
| handoff | `skills/productivity/handoff` | no |
| implement | `skills/engineering/implement` | no |
| implement-spec | `skills/engineering/implement-spec` | no |
| improve-codebase-architecture | `skills/engineering/improve-codebase-architecture` | no |
| pr | `skills/engineering/pr` | yes: the sections are pstack's (`Why`, `What changed`, `Scope`, `Tradeoffs`, `Blast Radius`) with `Reversibility` and `Evidence`; upstream has `Summary`, `Evidence`, `Merge Danger`. The menu of visuals is upstream's, moved under `What changed` |
| prototype | `skills/engineering/prototype` | no |
| research | `skills/engineering/research` | no (dependency of wayfinder) |
| setup-matt-pocock-skills | `skills/engineering/setup-matt-pocock-skills` | no |
| setup-ts-deep-modules | `skills/in-progress/setup-ts-deep-modules` | no (upstream marks it in-progress) |
| tdd | `skills/engineering/tdd` | no |
| to-spec | `skills/engineering/to-spec` | no |
| to-tickets | `skills/engineering/to-tickets` | no |
| wayfinder | `skills/engineering/wayfinder` | no |
| writing-for-agents | `skills/productivity/writing-for-agents` | no |

When you change a copied skill, set "Changed here" to what changed and why.

### UI and motion skills

Installed with the [`skills` CLI](https://github.com/vercel-labs/skills) as copies (`--copy -a claude-code`), not symlinks, so worktrees and cloud sessions get them. `skills-lock.json` at the repo root pins each one to its upstream commit and content hash. All three upstreams are MIT licensed.

| Skill | Upstream | Changed here |
| --- | --- | --- |
| animate | [emilkowalski/skills](https://github.com/emilkowalski/skills) `skills/animate` | no (web motion, `apps/web`) |
| animate-expo | emilkowalski/skills `skills/animate-expo` | no (motion in `apps/mobile`) |
| animation-performance | emilkowalski/skills `skills/animation-performance` | no (referenced by apple-design and gestures) |
| apple-design | emilkowalski/skills `skills/apple-design` | no |
| emil-design-eng | emilkowalski/skills `skills/emil-design-eng` | no |
| gestures | emilkowalski/skills `skills/gestures` | no |
| review-animations | emilkowalski/skills `skills/review-animations` | no (user-invoked only) |
| impeccable | [pbakaus/impeccable](https://github.com/pbakaus/impeccable) `.agents/skills/impeccable` | no |
| better-accessibility | [jakubkrehel/skills](https://github.com/jakubkrehel/skills) `skills/better-accessibility` | no (WCAG 2.2 review, mainly `apps/web`; its handoffs to `better-colors`, `better-writing` and the other `better-*` skills point to skills we don't have: Impeccable covers contrast and copy) |

Impeccable is installed without its design hook: the hook runs on every edit and checks HTML/CSS only. Its `scripts/impeccable` launcher downloads a checksum-verified engine binary to `~/.impeccable/` on first run. Its `init` command writes `PRODUCT.md`; set `## Platform` there so its commands apply Apple HIG and Material guidance to `apps/mobile`.

Left out on purpose: Emil's web-only or overlapping skills (`mobile-native`, `fix-layout-shift`, `ask-sonner`, `pick-ui-library`, and `prototype`, whose name clashes with ours), and the rest of jakubkrehel/skills. A trial review of the web home screen found its other `better-*` skills mostly repeated Impeccable; only `better-accessibility` caught problems Impeccable missed (a 5-second Undo toast, a single-key shortcut that can't be turned off, live regions that mount with their text).

### pstack skills

From [cursor/plugins](https://github.com/cursor/plugins) `pstack/skills/<name>`, installed from `main` with the same CLI and options. `skills-lock.json` records `ref: main` and the commit installed, so `npx skills check` and `npx skills update` cover them like the UI skills. MIT licensed: see `LICENSE-pstack`. Upstream makes all of them user-invoked only (`disable-model-invocation: true`). We removed that line from six, so Claude and other skills can invoke them: `how`, `why`, `unslop`, `principle-type-system-discipline`, `principle-boundary-discipline` and `typescript-best-practices`. The rest stay user-invoked only. With the line gone, the `paths` field of `typescript-best-practices` works: Claude loads the skill when it works with `.ts` or `.tsx` files.

The whole pstack plugin is also on, in `.claude/settings.json`, for `/pstack:poteto-mode` and the skills it routes to. The copies stay: they load in a session that has no plugin, such as a cloud run or an agent workflow, and six of them carry the change above. The plugin's skills have the `pstack:` prefix, so the names don't clash. `AGENTS.md` says which rule wins where the plugin and this repo differ.

`skills-lock.json` keeps the upstream commit and hash for those six, so `npx skills check` lists them as "has local changes"; that is expected. When `npx skills update` takes a new upstream version it overwrites the change, and `npx skills install --force` does too: remove the line from the six again afterwards.

| Skill | Changed here |
| --- | --- |
| blast-radius | no (on trial; complements `code-review`: that one checks standards and spec, this one looks for breakage outside the diff; it mentions the pstack skill `arena`, which only the plugin has) |
| bro | no |
| correct | no |
| how | removed `disable-model-invocation` so teach can run it (its "Task subagent `generalPurpose`" is Cursor's name for a read-only general-purpose agent) |
| in-your-own-words | no |
| ketchup | no (uses bro's voice) |
| principle-boundary-discipline | removed `disable-model-invocation` so typescript-best-practices, which cites it, can load it |
| principle-type-system-discipline | removed `disable-model-invocation` so typescript-best-practices, which applies it first, can load it |
| sharpen | no |
| teach | no (runs how and why, writes through unslop) |
| typescript-best-practices | removed `disable-model-invocation` so its `paths` field loads it for `.ts` and `.tsx` files (no TS style skill here before; repo rules in Biome, `packages/README.md` and `codebase-design` win where they differ) |
| unslop | removed `disable-model-invocation` so teach can write through it |
| why | removed `disable-model-invocation` so teach can run it |

## Our own

- **delete-comment**: triaging the comments the ratchet still allows, then deleting them, writing ADRs and filing issues.
- **database-migrations**: writing, testing and shipping Supabase migrations in this repo.
- **screenshots**: before/after screenshots of a visual change, both apps and both themes, posted on its pull request. Scripts in `scripts/screenshots/`; images on the `screenshots` branch.
- **verify-web**: driving one web feature locally the way a person would, with proof from the screen and the database. Scripts in `scripts/verify-web/`; the start-up steps in `scripts/local-web/` are shared with the web e2e and the screenshots. Written with the method of pstack's [`create-verification-skill`](https://github.com/cursor/plugins/tree/c49b37a2c0e7bede60a71ad7322e3f12c337a3da/pstack/skills/create-verification-skill) (MIT, Lauren Tan: see `LICENSE-pstack`), without its feature map: `docs/features.md` is ours.
- **mutation-testing**: reading a Stryker JSON report and acting on surviving mutants. Assumes `npm run test:mutation` and a `reports/` folder ignored by git; neither exists until Stryker is set up.

## Updating from upstream

- mattpocock skills: clone upstream, `diff -r` each folder against the copy here, take what you want, then update the commit SHA above.
- UI, motion and pstack skills: `npx skills check` reports upstream updates and local edits; `npx skills update <name>` takes them and rewrites `skills-lock.json`. It overwrites the folder, so record any local change in the table first.

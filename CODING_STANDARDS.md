# Coding standards

## Fail by throwing, not by returning an error

A data function that cannot continue throws. It does not return an error
shape for the caller to unpack.

```ts
const { data, error } = await supabase.from('watch_entries').select('*, media(*)');
if (error) throw error;
```

React Query then sees the failure as a failure, and the screen has one
success path. A returned error shape gives every caller a second path to
forget about.

Supabase returns its errors, so code that takes only `data` reads an outage as
"nothing found". The Biome plugin in `lint/ignored-errors/` refuses that, and a
call whose whole result is dropped. A deliberate exception is a `biome-ignore`
comment with its reason, on the line before.

## Parse untrusted input once, at the edge

Route params, **Catalogue** and **NAS** responses, and request bodies in
`supabase/functions/` are parsed into a typed value by one function at the
boundary, before they reach a query or a component. After that the value has
a type and you do not check it again. Turn strings into numbers in that
function, and reject what doesn't parse: `Number("")` is `0`, so an empty
`id` param becomes a real-looking id.

External replies are decoded with Valibot (ADR 0036). The schema sits unexported beside the request that uses it, and names only the fields the code reads. In `packages/client`, only `decode.ts` calls `safeParse`: a failure carries the path and the expected type, never the value.

- A field the code has a fallback for may be missing or `null`. One bad item fails the whole reply.
- A schema that produces a domain type lists all its fields with `satisfies Record<keyof T, v.GenericSchema>`. A type that only describes a reply is inferred with `v.InferOutput`.
- A reply sent back as a request body uses `looseObject`, and a round-trip test proves an unknown field survives. `object` drops it without a type error.

## A database answer keeps its generated type

The Supabase client works out an answer's type from the `select` and
`packages/domain/src/db.ts`. Return that answer as it is: a cast to a handwritten row
lets a misspelled column compile. Where the generated type is wrong, correct
only that part and derive the rest, as `TimelineItemRow` in
`packages/client/src/watch/api.ts` does for the columns a database function can leave
null.

The Biome plugin in `lint/double-casts/` refuses a double cast
(`as unknown as X`) and a cast to `never` in `packages/client`, outside tests and
fakes; `noExplicitAny` refuses `as any`. The plugin can't see a single cast
(`data as X`), which can still hide a null, two casts split over two statements, an answer
passed through an `unknown` parameter, or a type set with `.returns<X>()` or
`.overrideTypes<X>()`. It leaves `supabase/functions`, whose client has no
`Database` type.

## Check permission in the database, not only in the UI

Hiding a button protects nothing: anyone signed in can call the Supabase API
directly. Every rule about who may read or write a row is an RLS policy, and
a pgTAP test in `supabase/tests/database/` proves it. Until #47, a sender
could **Accept** their own **Friend Request** because the policy let either
side update it.

## A screen does not query data a feature owns

Screens in `apps/mobile/app/` get their data from the feature's hooks and
its `api.ts` in `packages/client/src/<feature>/`, and do not query the
Supabase client themselves. A query in a screen splits the feature's rules
across two files, and the feature's tests stop covering what the screen
shows.

## Arrange tests through the module under test

Test setup calls the module's own functions. When the function you need does
not exist, add it to the module rather than inserting rows directly, so a
change to how the module stores its data leaves its tests alone.

## A test waits for the event, not for a while

A test that sleeps 20 ms passes until the machine is busy. Wait on a promise the
test resolves itself, or let pending promises finish with
`setTimeout(resolve, 0)`. The Biome plugin in `lint/fixed-waits/` refuses any
other `setTimeout` in tests and fakes.

## A faked network call answers with a real `Response`

A hand-made reply such as `{ ok: true, json }` lacks `headers` and `text()`, and
its body can be read twice, so a test passes on code that fails against a real
server. Use `fakeFetch` from `supabase/functions/_shared/fakeFetch.ts`, which the
apps and packages import as `@watchline/functions/_shared/fakeFetch`: it is typed as
`fetch`, keeps the requests made, and comes with `jsonReply`, `stalled` and
`stalledBody`. `replyWith`, `answerWith` and `fakeArr` in `packages/client` are
built on it.

The Biome plugin in `lint/fetch-casts/` refuses a cast to `typeof fetch`, in any
file, and any cast assigned to `global.fetch`. It can't see a cast to
`Response`, a cast through an alias of the type, or an untyped `jest.fn()`
assigned without a cast.

## A test runs the real Supabase client on a fake network

A hand-made client lacks what the real one does: it accepts a wrong table, filter
or method, and the test still passes. Run the real client and answer its requests:

- in `packages/client`, `clientForEachTest` or `newClientInEachTest` from
  `fakeClient.ts`, with `answerWith` or `replyWith` from `fakeSupabase.ts`;
- in an Edge Function, `fakeAdmin`, `adminReading` or `adminFailing` from
  `supabase/functions/_shared/fakeAdmin.ts`;
- in an app, `createClient` from `@watchline/client`, with `global.fetch` set to
  `fakeFetch`.

The Biome plugin in `lint/client-casts/` refuses a cast to `Client`,
`SupabaseClient` or `ReturnType<typeof createClient>`, in any file. It also refuses
`as never` where the syntax shows a client: a property or prop named `client`,
`admin`, `supabase` or `supabaseClient`, or a variable declared as a client. It
can't see `as never` passed as an argument, a cast through an alias or a union of
the type, or a module replaced with `jest.mock`.

## A split the token limit forced is in scope

No file goes over 5000 tokens, so a one-line fix to an oversized file arrives
with a split. That split belongs to every ticket. Review it as a move: the
code arrives unchanged in its new home, and the new files follow every rule
here.

`scripts/checkFileSize.ts` enforces the limit, estimating tokens as characters
÷ 4. Which files it checks, and which generated ones it skips, is set in
`scripts/fileSize.ts`. GitHub workflows are exempt: splitting one into reusable
workflows changes its inputs, secrets, permissions and runs, so it is never
just a move. The pre-commit hook runs it on
the staged files; CI and `npm run check` run it on every tracked file. Run it
yourself with `npm run check:size`.

## Wrap related writes in one database function

Two writes that must both land, or neither, go in one Postgres function
called with `supabase.rpc`. The client has no transactions: two calls from
the app are two requests, and if the second fails the first stays, leaving a
state nothing knows how to read.

## Do not read from the database in a loop

One query per item is N+1 queries. Embed the related rows in the select
(`select('*, media(*)')`) or make one query with `.in()`.

## Paginate anything that can grow

A query with no limit is fine on a seeded database and slow on a real one.
If the row count is a function of how long the product has been alive, add a
limit or `.range()`. The Data API cuts an answer at 1000 rows without an error,
so a list that can pass that goes through `readInPages` (ADR 0017). The Biome
plugin in `lint/unpaged-reads/` refuses an awaited table read with no end. It
can't see a database function that returns rows: page those yourself.

## Soft-delete anything a person can point at

If another row references it, or a person has a link to it, do not delete
it. Mark it deleted and filter it out on read. The exceptions are the ones
the glossary says are erased: **Untrack** and **Delete Account**.

## Enumerations live in the schema

A status string the code compares against is a Postgres enum in a migration,
and the code uses its generated type from `@watchline/domain` (`packages/domain/src/db.ts`), not a literal
repeated in several files.

```ts
type WatchStatus = Enums<'watch_status'>;
```

## Inject the clock

A function that calls `Date.now()` or `new Date()` cannot be tested at a
fixed moment. Take the time as an argument, as `packages/domain/src/watch/seriesProgress.ts`
takes `today`. The clock itself is only the default, as in `now = () => new
Date()`. The Biome plugin in `lint/clock-reads/` refuses any other read. A time
that is only written down is a `biome-ignore` comment with its reason.

## Keep secrets on the server

Anything in the app bundle is public, including every `EXPO_PUBLIC_*`
variable. A secret is read only in `supabase/functions/`, with
`Deno.env.get`.

## Do not put a side effect in the render path

Rendering is for working out what the output is, not for doing something.
Anything that touches the outside world belongs in an effect, an event
handler or a mutation.

## Key a controlled field by the record it edits

A form field whose value lives in `useState` keeps that state when the record
changes underneath it. Give the component a `key` of the record's id, so
moving to another record starts a fresh draft; otherwise one **Watch
Entry**'s unsaved **Rating** notes carry onto the next, and Save overwrites
it.

```tsx
return <RatingSheet key={entry.id} entry={entry} />;
```

## Client and server share one normalisation

When the server trims, lowercases or measures a value before it stores it,
the client applies the same rule before it compares or counts. Put the
function in `packages/domain` and import it from `@watchline/domain`; where the server
side is an Edge Function, it keeps its own copy (docs/adr/0009). A
**Username** is unique regardless of case, so the client lowercases before it
checks one.

## Import a helper, do not copy it

Two copies of a function drift apart, and a fix reaches only one. When a second
file needs one, move it to where both can import it: a package,
`supabase/functions/_shared/`, or a `fake*.ts` beside the tests. The same goes for
steps repeated inside two tests or components, and for a regular expression.

`scripts/checkCopies.ts` enforces this. It names the original when a change adds
to a second file one of these, whatever the local names and types are:

- a top-level function of 20 tokens or more;
- four or more statements in a row, wherever they sit, with at least 40 tokens
  outside the lines that only call a hook;
- a regular expression of 10 characters or more, slashes and flags included.

`scripts/function-copies-baseline.json` lists the copies allowed, each with its
reason, and only shrinks unless an ADR allows a new one. An entry's `name` is the
function's name, the first line of the statements, or the expression. The check
can't see a near-copy (one changed text or an extra line in the middle), three
repeated statements, a repeat inside one file, or repeated JSX and object fields.

An app or a package imports a backend file by name, as
`@watchline/functions/sync-media/freshness`, and only the files listed in
`packages/functions/package.json` have one (ADR 0009). `npm run check:deps` refuses a
relative path into `supabase/functions` from `apps/` or `packages/`. It can't see a
path in a string, such as `jest.mock('../…')`, and leaves `scripts/` alone.

## A tool has one version everywhere

The Supabase CLI, Deno and `hog` are each installed from several files. Change a
version in all of them at once: `scripts/toolVersions.test.ts` finds every copy in
`.github/`, the shell scripts and each `package.json`, and names the file that
disagrees. It can't see a version set in EAS or on a person's machine, or whether
`hog-sha256` belongs to its `hog-version`. A new tool goes in
`scripts/toolVersions.ts`.

## Derive, do not store

If a value can be worked out from another value you already hold, work it out.
Storing it gives you two things that must agree, and one day they will not.

```ts
// Bad
const [entries, setEntries] = useState(rows);
const [count, setCount] = useState(rows.length);

// Good
const [entries, setEntries] = useState(rows);
const count = entries.length;
```

## An Edge Function's rules run without Deno

An Edge Function's `index.ts` only reads the environment, builds the
adapters (Supabase, Expo push, TMDB) and calls `Deno.serve`. Everything it
decides lives in modules that use no Deno global and take those adapters as
arguments, so Jest tests them like any other code. A module that needs the
environment reads it through `globalThis`.

## An Edge Function logs through the shared logger

A log keeps what it is given, and an error or a request can carry an address or
what a person typed. `createLog` in `supabase/functions/_shared/log.ts` writes
text fixed in the code, the facts listed in `LogFacts`, and a masked summary of
an error: never an address or the error's details. The Biome plugin in
`lint/function-logs/` refuses `console` and the other ways to print.

An answer goes out through `json` in `_shared/http.ts`, and `requireCaller` in
`_shared/caller.ts` says who is calling.

## Every outgoing call has a timeout

A `fetch` with no deadline waits as long as the other side does: in an Edge
Function until the wall-clock limit kills the whole run, on a phone while the
person watches a spinner. Pass a `signal` from
`AbortSignal.timeout(ms)`, and keep reading the body under the same signal:
a server can stall after sending its headers. Take the duration as an
argument so a test can make it short, as `expoPush` in
`supabase/functions/_shared/push.ts` does. The Biome plugin in `lint/deadlines/`
refuses a `fetch` without a `signal` in `supabase/functions` and
`packages/client`; one that passes its caller's `init` on is left to the caller.

## Query keys come from the feature's key factory

A query key is written only in its feature's `*Keys.ts` factory, never
inline, so the feature's `.all` refreshes every query it owns and a typo
cannot silently miss one. When a cached query's key or data changes shape,
bump `CACHE_VERSION` in `apps/mobile/src/lib/queryPersist.ts`: the mobile
cache is persisted, and an over-the-air update does not change the app
version that would otherwise discard it (ADR 0023).

## The code carries no comments

Name and extract until the code says what it does. A product or design
decision ("a **Dropped** **Series** is never reopened automatically") goes in
an ADR in `docs/adr/`, where it can be found and superseded. A hack goes in a
GitHub issue, where it gets fixed. A comment holding either goes stale the
moment someone changes the code without reading it.

`scripts/checkComments.ts` enforces this as a ratchet: each file may hold no
more comments than `scripts/comments-baseline.json` allows, and the baseline
only goes down. Which files it counts, and which comments it skips (tool
directives such as `biome-ignore`, shipped migrations, generated files), is
set in `scripts/comments.ts`. The pre-commit hook checks the staged files;
CI and `npm run check` check every tracked file, and fail when a file holds
fewer comments than its baseline, until `npm run check:comments -- --update`
locks the lower count in. `/delete-comment` clears the comments that remain.

A GitHub workflow is the exception: YAML has no names to rename and no
functions to extract into, so a reason tied to one line can only sit on that
line. `.github/workflows/` is outside the ratchet, and each reason goes where
its reader will find it:

| The reason…                                                      | Goes in                                         |
| ---------------------------------------------------------------- | ----------------------------------------------- |
| matters only to whoever edits this line                          | a comment on that line                          |
| spans several files, or records a choice against alternatives    | an ADR, and the file's header points to it      |
| is a step a person does once (a secret, a label, an environment) | `docs/agent-factory.md` or `docs/deployment.md` |
| repeats what the YAML already says                               | nowhere                                         |

A guard such as "`pull_request`, never `pull_request_target`" stays on its
line even when an ADR explains it: whoever is about to change that line will
not open the ADR first.

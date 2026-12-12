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

## Parse untrusted input once, at the edge

Route params, **Catalogue** and **NAS** responses, and request bodies in
`supabase/functions/` are parsed into a typed value by one function at the
boundary, before they reach a query or a component. After that the value has
a type and you do not check it again. Turn strings into numbers in that
function, and reject what doesn't parse: `Number("")` is `0`, so an empty
`id` param becomes a real-looking id.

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
limit or `.range()`.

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
takes `today`.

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

## A decision lives in an ADR, not a comment

Name and extract until the code needs no comment. A product or design
decision ("a **Dropped** **Series** is never reopened automatically") goes in
an ADR in `docs/adr/`, where it can be found and superseded. A comment
holding one goes stale the moment someone changes the code without reading
it.

When a diff touches a comment that records a decision, delete the comment,
write the ADR if the decision still stands, and name both in the PR. Several
such comments in one area mean decisions are skipping the ADR step: flag
that in the PR too.

## Effect stays inside the module

A module may use Effect inside, but what it exports keeps plain signatures:
functions return a `Promise` and take and give plain types, and a failure
rejects with the module's own error class. A caller, a hook or a screen never
sees an `Effect`, a `Layer` or a tagged error, so React Query and the code
around it stay as they are.

```ts
// Bad
export const fetchRootFolders = (target: Target): Effect.Effect<RootFolder[], ArrError> =>
  arrRequest(target, '/rootfolder', RootFolders);

// Good
export const fetchRootFolders = (target: Target): Promise<RootFolder[]> =>
  Effect.runPromise(arrRequest(target, '/rootfolder', RootFolders));
```

Code the mobile app bundles imports Effect by module path, because Expo's
Metro does not tree-shake: `import * as Option from 'effect/Option'`, not
`import { Option } from 'effect'`.

Use the v4 names, not the v3 ones you may remember: `Result`, not `Either`;
`Context.Service` for a service, not `Context.Tag` or `Effect.Service`.

# Where Effect would change Watchline's code

Research for #254, part of the map #252 ("Should Watchline adopt Effect?"). This branch is never merged.

**Gist:** Effect earns its place at the I/O edges: sync-media's TMDB adapter, the NAS client, and the parsers for untrusted JSON. There it replaces hand-written timeouts, polling, worker pools, `instanceof` error mapping and about 150 lines of type guards. It earns little in `packages/domain`, which is pure, synchronous and already exhaustive, and little in the dependency injection, because the code already passes ports in as plain objects.

## Scope and sources

- Code audited at `master` `9d6ba10`. Line numbers refer to that commit.
- Rules this audit respects: Effect stays inside module boundaries, and public signatures stay plain `Promise`s and plain types (#252). `CODING_STANDARDS.md` "Fail by throwing" and "Parse untrusted input once, at the edge". ADR 0006 sets what the apps share and ADR 0009 says Edge Functions keep their own copies. ADR 0024 says a failed change is reported once and ADR 0025 says a Track or Status change waits for the server. ADRs 0024 and 0025 exist only on the unmerged branch `origin/remove-code-comments` (commit `9813961`), and this audit read them there.
- Effect API shapes come from the published `effect@4.2.1` package (npm `latest` on 2026-12-12; `beta` and `rc` tags also exist). They were read from its `src/*.ts`, not from memory. The names used below all exist in 4.2.1:
  - `Data.TaggedError`, `Schema.TaggedError<Self>()(tag, fields)`
  - `Context.Service<Self, Shape>()(key)`, `Layer.succeed`, `Effect.provideService`
  - `Effect.fn`, `Effect.gen`, `Effect.tryPromise({ try: (signal) => …, catch })`
  - `Effect.timeout` (fails with `Cause.TimeoutError`), `Effect.retry({ schedule, times, while })`
  - `Effect.forEach(…, { concurrency })`, `Effect.catchTag(s)`, `Effect.runPromise`
  - `Schedule.spaced`, `Schedule.exponential`, `Schedule.recurs`
  - `Schema.Struct`, `Schema.Literals`, `Schema.NullOr`, `Schema.optionalKey`, `Schema.Array`, `Schema.Int`, `Schema.decodeUnknownEffect`, `Schema.decodeUnknownSync`, `Schema.brand`
  - `Match.tagsExhaustive`
  - HTTP lives under `effect/http`: `HttpClient.retryTransient`, `HttpClientResponse.schemaBodyJson`, `FetchHttpClient.layer`.
- **Fact that makes the boundary rule cheap:** `Effect.runPromise` rejects with the _original_ typed error. In `src/internal/effect.ts`, `causeSquash` returns `reason.error` for the first `Fail`. A `Data.TaggedError` extends `Error` (`Cause.YieldableError`). So a ported module can keep its public `Promise<T>` signature, and callers' `instanceof EntryError` checks keep working, including the one in `mutationFailures.ts:18` (ADR 0024).

Counts outside tests: `packages/client/src` has 68 `throw` and 27 casts (`as X`). `supabase/functions` has 31 `throw` and 29 casts. `packages/domain/src` has 0 `throw` and 5 casts.

## Findings

Gain is the gain _to this code_ if the module were ported. It does not count adoption costs (#253, #255, #256).

### 1. sync-media: CatalogueError and SyncFailed, mapped with `instanceof`

`supabase/functions/sync-media/catalogue.ts:83-94` (`CatalogueError`), `sync.ts:72-80` (`SyncFailed`), `sync.ts:96-104`, `index.ts:100-111`, `catalogue/handler.ts:216-223`.

**Today:** every adapter throws `CatalogueError`. `createSync` catches `unknown` and re-wraps anything that is not a `CatalogueError` as `unavailable` (`String(e)`). The handler then tells `SyncFailed`, any other error and a 500 apart with `instanceof`. None of the signatures says which errors can occur. The `Catalogue` interface only says it in a doc comment (`catalogue.ts:97`).

```ts
// before (sync.ts:96)
try { snapshot = await catalogue.fetch(ref); }
catch (e) {
  const failure = e instanceof CatalogueError ? e : new CatalogueError('unavailable', String(e));
  if (!copy) throw new SyncFailed(failure.kind, failure.message);
  …
}
```

```ts
// after
class CatalogueError extends Data.TaggedError('CatalogueError')<{
  kind: 'not_found' | 'unavailable'; message: string }> {}
class SyncFailed extends Data.TaggedError('SyncFailed')<{ kind: CatalogueErrorKind; message: string }> {}

const sync = Effect.fn('sync')(function* (request: SyncRequest) {
  const store = yield* MediaStore;                      // Effect<…, StoreError>
  const copy = yield* store.find(request);
  …
  return yield* catalogue.fetch(ref).pipe(              // Effect<MediaSnapshot, CatalogueError>
    Effect.flatMap(store.apply),
    Effect.map((media) => answer(media, true, null)),
    Effect.catchTag('CatalogueError', (failure) => copy
      ? store.recordFailure(ref, failure.message).pipe(Effect.map((kept) => answer(kept ?? copy, false, failure.kind)))
      : Effect.fail(new SyncFailed(failure))));
});
// index.ts: Effect.catchTags({ SyncFailed: (e) => json(…, e.kind === 'not_found' ? 404 : 502) })
```

**Gain: medium.** The error union appears in the type (`Effect<SyncResult, SyncFailed | StoreError>`), and the `String(e)` fallback becomes a defect instead of a silent `unavailable`. But there are only two error kinds today, and `sync.test.ts` already pins the behaviour.

**Constraint:** `catalogue.ts` is one of the files the apps import (ADR 0009, ADR 0006 #127). It must stay free of runtime imports, so the tagged error moves to its own file and `catalogue.ts` keeps only the `CatalogueErrorKind` type.

### 2. sync-media scheduled run: hand-written worker pool

`supabase/functions/sync-media/sync.ts:136`, `sync.ts:150-172`.

**Today:** a `queue.shift()` worker pool of `SCHEDULED_CONCURRENCY = 4`. Results are pushed into a shared mutable `result`, and `failed` is re-sorted by `ids.indexOf` (O(n²)) to restore the order.

```ts
// before
const queue = [...ids];
const worker = async () => {
  for (let id = queue.shift(); id !== undefined; id = queue.shift()) await syncOne(id);
};
await Promise.all(Array.from({ length: SCHEDULED_CONCURRENCY }, worker));
result.failed.sort((a, b) => ids.indexOf(a.mediaId) - ids.indexOf(b.mediaId));
```

```ts
// after
const outcomes = yield* Effect.forEach(ids, (mediaId) =>
  sync({ mediaId, maxAgeHours: SCHEDULED_MAX_AGE_HOURS }).pipe(
    Effect.map((s) => ({ mediaId, s })),
    Effect.catchTags({ SyncFailed: (e) => Effect.succeed({ mediaId, error: e.kind }) }),
    Effect.catchCause(() => Effect.succeed({ mediaId, error: 'internal' as const }))),
  { concurrency: SCHEDULED_CONCURRENCY });          // ordered output: no re-sort
```

**Gain: medium.** It removes about 10 lines of the subtlest code in the function, and the output keeps its order by construction. It also gives a function-wide timeout for free (`Effect.timeout`) against the Edge Function's wall-clock limit, which today is managed only by picking the concurrency.

### 3. TMDB adapter: unbounded fan-out, no retry, unvalidated JSON

`supabase/functions/sync-media/tmdbCatalogue.ts:164-185` (`get`), `:188-189` (`inBoth`), `:225-249` (`season`), `:307-320` (`fetch`), `:40-90` (the `Tmdb*` interfaces).

**Today:** `get<T>` returns `(await res.json()) as T`. Only `results` and `episodes` are checked to be arrays (`:205`, `:235`), and every other field is trusted. `fetch` on a Series runs `Promise.all` over _every_ Season, with two calls per Season (`inBoth`), and has no limit. With the scheduled run's 4 Media at once, a long Series fires dozens of TMDB calls together. Nothing retries a 429 or a 5xx: one throttled Season call fails the whole snapshot, which is correct because a snapshot is never partial, and that is exactly why a retry is worth having.

```ts
// after
const TmdbSeason = Schema.Struct({
  name: Schema.optionalKey(Schema.String),
  episodes: Schema.Array(Schema.Struct({
    episode_number: Schema.Int, name: Schema.optionalKey(Schema.String),
    air_date: Schema.optionalKey(Schema.NullOr(Schema.String)) })) });

const get = <S extends Schema.Top>(schema: S, path: string, language: Language) =>
  HttpClient.get(`${BASE}${path}?${query(language)}`).pipe(
    Effect.flatMap(HttpClientResponse.schemaBodyJson(schema)),
    Effect.mapError(toCatalogueError(path)),     // 404 → not_found, rest → unavailable
    Effect.timeout('10 seconds'));
// client: HttpClient.filterStatusOk + HttpClient.retryTransient({ schedule: Schedule.exponential('250 millis'), times: 3 })

const seasons = yield* Effect.forEach(media.seasons ?? [], (s) => season(ref.tmdbId, s.season_number),
  { concurrency: 4 });
```

**Gain: high.** Three real gaps close in one place: the call fan-out gets a bound, transient TMDB failures get retried (`retryTransient` also honours `Retry-After`), and the shapes are validated once, as `CODING_STANDARDS.md` "Parse untrusted input once" asks. The recorded-response contract tests (`catalogue.contract.test.ts`, `recordings/`) give a ready-made parity check. All three gaps can also be fixed without Effect (a semaphore, a retry loop, Zod), at roughly 3× the lines.

### 4. NAS client: the timeout stops before the body is read, plus a hand-written poll

`packages/client/src/nas/api.ts:12-27` (`ArrError`), `:37-71` (`arrFetch`), `sonarr.ts:75-86` (`waitForEpisodes`), `sonarr.ts:141-147`, `radarr.ts:23-64`.

**Today:** `arrFetch` arms an `AbortController` timer and clears it in `finally` right after `fetch` resolves (`:59`). The body is then read with `res.text()` (`:64`) with no timeout at all, so a NAS that sends headers and then stalls hangs the request. The result is `JSON.parse(text) as T` (`:67`), unvalidated. `waitForEpisodes` is a `for` loop with `setTimeout` (10 × 1.5 s).

```ts
// before
const timer = setTimeout(() => controller.abort(), write ? WRITE_TIMEOUT_MS : READ_TIMEOUT_MS);
try { res = await fetch(…, { signal: controller.signal }); } catch { throw new ArrError('unreachable'); }
finally { clearTimeout(timer); }
const text = await res.text();                         // not under the timeout
```

```ts
// after
class ArrError extends Data.TaggedError('ArrError')<{ kind: ArrErrorKind; detail?: string | number }> {}

const arrFetch = <S extends Schema.Top>(target: Target, path: string, schema: S, write?: Write) =>
  Effect.tryPromise({
    try: (signal) => fetch(`${target.url}/api/v3${path}`, { …, signal }),   // signal aborts on timeout/interrupt
    catch: () => new ArrError({ kind: 'unreachable' }) }).pipe(
    Effect.flatMap(readBody(schema)),                  // 401 → unauthorized, !ok/non-JSON → http
    Effect.timeout(write ? '30 seconds' : '8 seconds'),// covers headers *and* body
    Effect.catchTag('TimeoutError', () => Effect.fail(new ArrError({ kind: 'unreachable' }))));

const waitForEpisodes = (config: ArrConfig, seriesId: number) =>
  arrFetch(config, `/episode?seriesId=${seriesId}`, Schema.Array(SonarrEpisode)).pipe(
    Effect.filterOrFail((e) => e.length > 0, () => new ArrError({ kind: 'not-ready' })),
    Effect.retry({ schedule: Schedule.spaced('1500 millis'), times: 9,
                   while: (e) => e.kind === 'not-ready' }));

export const requestSeries = (…): Promise<RequestResult> => Effect.runPromise(requestSeriesEffect(…));
```

**Gain: high.** It fixes a real hang, the poll turns declarative, and Sonarr and Radarr responses get validated, all behind unchanged `Promise` exports (`useDownloads`, settings screens). Cost: Effect then ships in both app bundles through `packages/client` (a #253 input).

### 5. useDownloads and DownloadError: an `unknown` inside a typed error

`packages/client/src/nas/downloadError.ts:4-25`, `useDownloads.ts:112-125`, `:131-178`.

**Today:** `DownloadProblem` carries `error: unknown`. `request` uses `try/catch/finally` to re-throw `DownloadError`, track `ArrError.kind` through `instanceof`, and wrap everything else.

```ts
// after (inside the hook's async function, still returning Promise<DownloadOutcome>)
const program = requestEffect(scope, profileId).pipe(
  Effect.tapError((e) => Effect.sync(() => track('download_failed', { …, reason: e._tag === 'ArrError' ? e.kind : 'other' }))),
  Effect.mapError((e) => new DownloadError('request', service, { kind: 'nas', error: e })), // e: ArrError | CatalogueFailure
  Effect.ensuring(Effect.sync(() => setPending(false))));
return Effect.runPromise(program);
```

**Gain: low.** It is tidier, but the hook stays React and TanStack-shaped. Most of the benefit arrives by porting finding 4, after which `e` is already typed. Not worth porting on its own.

### 6. The catalogue function's parser: about 100 lines of type guards

`packages/client/src/catalogue/catalogueFunction.ts:16-116`.

**Today:** `isObject` / `isText` / `isTextOrNull` / `isCount` guards and four `…From` functions rebuild `MediaSummary`, `EpisodeInfo`, `SeasonInfo` and `MediaDetails`, with two `as` casts (`:91`, `:107`).

```ts
// after
const EpisodeInfo = Schema.Struct({
  seasonNumber: Schema.Int,
  episodeNumber: Schema.Int,
  title: Schema.String,
  airDate: Schema.NullOr(Schema.String),
});
const MediaSummary = Schema.Struct({
  tmdbId: Schema.Int,
  mediaType: Schema.Literals(['movie', 'tv']),
  title: Schema.String,
  posterPath: Schema.NullOr(Schema.String),
  backdropPath: Schema.NullOr(Schema.String),
  releaseDate: Schema.NullOr(Schema.String),
  overview: Schema.optionalKey(Schema.String),
});
const MediaDetails = Schema.Union([MovieDetails, SeriesDetails]); // discriminated on mediaType
const listFrom = Schema.decodeUnknownSync(Schema.Array(MediaSummary));
```

**Gain: medium.** About 100 lines become about 35, the parser cannot drift from the declared shape, and it needs no runtime beyond Schema. This is the cleanest test of the map's "Effect Schema only" partial outcome. Caveat: the domain types (`MediaSummary` and the others in `packages/domain/src/media/types.ts`) must stay plain interfaces, so the schema is checked against them (`satisfies Schema.Codec<MediaSummary>`) and is not their source.

### 7. Phone TMDB provider: casts and swallowed Season failures

`packages/client/src/catalogue/tmdb.ts:74-84` (`res.json() as Promise<T>`), `:153-171`.

**Today:** responses are cast to the expected shape, and `data.results.map` throws a `TypeError` on an unexpected body. `getDetails` fetches every Season in parallel and _swallows_ each failure into an empty Season (`catch { return …episodes: [] }`), so a throttled call silently shortens a Series.

**After:** the same `get(schema, path)` and `forEach({ concurrency })` shape as finding 3, with `Effect.retry` on transient failures instead of a silent `[]`.

**Gain: low to medium.** The validation is worth having, but this provider is slated to give way to the catalogue function (#55, note at `catalogueFunction.ts:121`). Port the function's parser (finding 6), not this file.

### 8. EntryError: the database's refusals

`packages/domain/src/watch/entryError.ts:18-70`, `packages/client/src/watch/api.ts:107-127`, `markFlow.ts:84-93`, `useMedia.ts:18-19`, `mutationFailures.ts:18`.

**Today:** `toEntryError` maps a PostgREST error whose `message` is a known kind into `EntryError`, `JSON.parse`s `details` with a cast (`:38`), and returns any other error unchanged (`EntryError | E`). `toEntryChange` casts the RPC result (`api.ts:108`). `entryErrorCode` switches on `instanceof`.

```ts
// after (domain stays plain; the schema lives with the parser)
const RefusedEpisodes = Schema.fromJsonString(
  Schema.Array(
    Schema.Struct({
      season_number: Schema.Int,
      episode_number: Schema.Int,
    }),
  ),
);
const refusedEpisodes = (details: string | null | undefined) =>
  Schema.decodeUnknownOption(RefusedEpisodes)(details ?? '').pipe(
    Option.map(toMarkRefs),
    Option.getOrElse(() => []),
  );
```

**Gain: low.** `EntryError` must stay a plain `Error` subclass, because it crosses into both apps, `i18n` reads it, and ADR 0024's `MutationCache.onError` tests `instanceof`. Making it a `Data.TaggedError` would still pass `instanceof` (see Scope), but it would add an Effect runtime import to `packages/domain`, which today imports nothing (ADR 0006). The only real gain is validating `details` and the RPC payload, and that belongs to the parser, not to the error.

### 9. Edge Function request bodies and webhooks: read by hand or not at all

- `supabase/functions/sync-media/sync.ts:176-207` (`readCadence`, `readSyncRequest`, `readFreshness`): a correct but hand-written parser of about 30 lines.
- `supabase/functions/nas-download-complete/index.ts:32-47` and `event.ts:6-53`: the webhook body is checked only to be an object, then handed to `describeEvent(event: WebhookEvent)`. A Sonarr payload with a non-array `episodes` or a non-string `title` flows straight into the push text (`episodes.length` on a string, `${title}` on an object).
- `supabase/functions/recommend-media/index.ts:36-37`, `:50`, `:88-89`, `:98-102`: reads the body as `any` (`body?.recommendationId`, `body?.mediaId`), with two `as unknown as` casts on joined rows and no catch-all around the handler.
- `supabase/functions/catalogue/handler.ts:152-173` (`readRoute`): already a clean tagged union, so a Schema would add little.

```ts
// after (sync-media)
const Freshness = Schema.Union([
  Schema.Struct({ maxAgeHours: Schema.Number.check(Schema.isGreaterThanOrEqualTo(0)) }),
  Schema.Struct({ anyCopy: Schema.Literal(true) }) ]);
const SyncRequest = Schema.Union([
  Schema.Struct({ mediaId: Schema.String.check(Schema.isUUID()), ...Freshness }), …]);
const body = yield* Schema.decodeUnknownEffect(SyncRequest)(json).pipe(
  Effect.mapError(() => new BadRequest()));
```

(The exact spread of a union into a struct needs `Schema.extendTo` or two unions. Treat this sketch as shape only, not as compiled code.)

**Gain: medium.** It is high for the NAS webhook and recommend-media, where the input is unvalidated today and arrives from outside, and low for sync-media, whose parser is already exhaustive and tested. These are small, separate entry points, so they port one at a time.

### 10. The auth session's profile read: retry and de-duplication

`packages/client/src/auth/authSession.ts:109-120` (`readProfile` retry loop with `setTimeout`), `:123-130` (`fetchProfile` joins a read in flight), `:156-179` (`start`, guarded by an `active` flag).

**Today:** this is a small hand-built state store. The retry loop is 10 lines, and the "join the read already under way" logic plus the `state.session?.user.id !== userId` guards make reads that are no longer wanted resolve without effect.

```ts
// after
const readProfile = (userId: string) =>
  Effect.tryPromise({
    try: () => client.from('profiles').select('*').eq('id', userId).maybeSingle().then(orThrow),
    catch: (e) => new ProfileReadError({ cause: e }),
  }).pipe(
    Effect.retry({ times: PROFILE_READ_RETRIES, schedule: Schedule.spaced(profileRetryDelayMs) }),
  );
// joining an in-flight read: Effect.cached / a FiberMap keyed by userId, interrupted on user switch
```

**Gain: low.** The retry shrinks, and `FiberMap` interruption could replace the stale-user guards. But the module's real contract is `useSyncExternalStore` plus `onAuthStateChange` plus `queryClient.clear()`, and its subtle parts (ADR 0007 Guest, ADR 0016/0029 Username) are domain ordering, not effect plumbing. The risk is high for little gain.

### 11. Push sending: no timeout on Expo, batches one at a time

`supabase/functions/_shared/push.ts:44-64` (`expoPush.send`), `_shared/notify.ts:106-124`.

**Today:** the call to Expo has no timeout. Batches of 100 go out one after another, and each failure is caught, logged and counted. `PushTicket[]` is cast (`:62`).

**After:** `Effect.timeout` and `retryTransient` on the Expo call, a `Schema.Array(PushTicket)` decode, and `Effect.forEach(batches, …, { concurrency: 2 })`, with each failure turned into a count by `Effect.catchCause`.

**Gain: low to medium.** The missing timeout is real, but one `AbortSignal.timeout(10_000)` fixes it. Batch volume is tiny at this app's scale.

### 12. Injecting fakes: MediaStore, Catalogue, PushStore, Accounts, fakeSupabase

`sync.ts:41-49` (`MediaStore`), `catalogue.ts:96-99`, `notify.ts:61-72`, `delete-account/handler.ts:5-12`, `packages/client/src/fakeSupabase.ts:52-71`, `nas/fakeFetch.ts`.

**Today:** the ports are already plain interfaces, passed in as a `deps` object (`createSync({ store, catalogue, now })`), and tests pass in-memory fakes. `fakeSupabase.ts` fakes at the `fetch` level, so the real `supabase-js` query builder runs in tests.

```ts
// after
class MediaStore extends Context.Service<MediaStore, {
  find(t: Target): Effect.Effect<MediaRow | null, StoreError>; … }>()('MediaStore') {}
// test: program.pipe(Effect.provideService(MediaStore, fakeStore))
```

**Gain: low.** `Context.Service` and `Layer` add requirement tracking in the type (`R`), but the code already gets the same testability from parameters, with no runtime. `fakeSupabase` must stay as it is, because `supabase-js` is not an Effect service, and faking it at `fetch` tests the real query builder. Wrapping the client in a service would test less.

## Where Effect would not help, or would make things worse

- **`packages/domain` rules** (`seriesProgress.ts`, `timeline.ts`, `releaseLine.ts`, `timeGrouping.ts`, `nas/state.ts`, `whereTo.ts`, `cascadeUndo.ts`): pure, synchronous functions over plain data that take the clock as an argument. There is no I/O, no failure channel and nothing to inject. `Match.tagsExhaustive` over `DownloadState` (`nas/state.ts:71-86`) or `Destination` (`whereTo.ts:46-61`) only restates what a TypeScript `switch` plus `noImplicitReturns` already checks. Adding Effect here would also give `domain`, which "imports nothing" (ADR 0006), its first runtime dependency. **Worse.**
- **Brand** for `mediaId` / `entryId` / `tmdbId`: these are real mix-up risks. `MarkVars` in `useMarkEpisodes.ts:18-24` carries both a `mediaId` and an `entryId` as `string`. But a Brand changes the public types of `domain` and `client`, which the boundary rule forbids, and every Supabase row type would need to be cast to it. **Not allowed under the constraint.**
- **`Schema` as the source of the domain types**: the types in `packages/domain/src/db.ts` are generated by `supabase gen types` and must stay generated. Schema belongs at the parsers (findings 3, 4, 6, 9), checked against the plain types, never in their place.
- **TanStack Query hooks** (`useMarkEpisodes.ts:56-139`, `useTrack.ts`, `useRemoveWithUndo.ts`, `pendingRemoval.ts`): the optimistic update, rollback and settle flow belongs to TanStack's `onMutate`/`onError`/`onSuccess`, and ADRs 0024 and 0025 hang on `meta` and on `MutationCache`. Effect inside `mutationFn` is possible, since it is still a `Promise`, but that is #255's question. Nothing in these hooks is effect plumbing that Effect would shorten.
- **Two-step sequences** (`markFlow.ts:60-93`, `recommendations/addToWatchlist.ts:21-31`, `delete-account/handler.ts:25-41`, `watch/track.ts`): 5 to 10 lines of `await` with one `try`. A generator would be longer.
- **`readInPages`** (`packages/client/src/readInPages.ts:15-25`, and its Deno copy `_shared/pages.ts`): a 6-line loop. `Stream.paginate` would be harder to read.
- **`attemptPushRegistration`** (`domain/src/notifications/attempt.ts:30-51`): this already _is_ a typed-result workflow (it returns a union of reasons), written in plain async.
- **`fakeSupabase.ts`**: see finding 12. Replacing it would weaken the tests.

## Costs this audit ran into (for the other tickets)

- **Jest:** `effect@4.2.1` is `"type": "module"`. The repo's Jest projects transform TypeScript through Babel with `plugin-transform-modules-commonjs` (`jest.config.js:6-25`) and do not transform `node_modules`. They would need a `transformIgnorePatterns` exception or ESM mode before the first test imports Effect. Stryker reuses this config (`jest.stryker.config.js`). This is the map's "not yet specified" item.
- **Deno (ADR 0009):** findings 1 to 3, 9 and 11 put `npm:effect@4.x` in `supabase/functions`. The shared files the apps import (`catalogue.ts`, `freshness.ts`, `fixtures.ts`, `recommend-media/rules.ts`) must stay free of Effect, because ADR 0009 says they hold "data and pure functions, with type imports only".
- **Gaps that do not need Effect:** the NAS body-read hang (finding 4), the missing Expo timeout (finding 11), the unvalidated webhook (finding 9) and the TMDB fan-out (finding 3) can each be fixed in plain TypeScript. The case for Effect is that it fixes them _uniformly_, with less code, not that nothing else can.

## Shortlist: modules for an agent to port as a prototype (#257)

1. **sync-media's TMDB path: `supabase/functions/sync-media/tmdbCatalogue.ts` + `sync.ts`** (findings 1, 2, 3). This is the richest use of Effect in the repo: typed errors, bounded concurrency, retry, Schema-validated responses and a timeout, all behind an HTTP boundary, so no public TypeScript signature changes at all. Recorded TMDB responses and `sync.test.ts` give a strict parity check. It also tests the ADR 0009 Deno import question for real. Keep `catalogue.ts` free of Effect.
2. **The NAS client: `packages/client/src/nas/api.ts` + `sonarr.ts` + `radarr.ts`** (finding 4). It fixes a real hang, replaces the poll loop with a `Schedule`, and validates responses, all behind unchanged `Promise` exports. It tests Effect inside `packages/client` (Jest ESM, bundle size, both apps) with no TanStack entanglement, because `useDownloads` just awaits the exports.
3. **Schema only: `packages/client/src/catalogue/catalogueFunction.ts`** (finding 6). This is the smallest port, at about 100 lines to about 35. It is the cheapest way to measure the map's "Schema only" partial outcome and Schema's bundle cost on the web on its own.

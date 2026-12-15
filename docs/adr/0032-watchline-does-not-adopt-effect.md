# Watchline does not adopt Effect

Watchline does not use [Effect](https://effect.website/) v4 anywhere: not in the hooks, `packages/domain`, the `packages/client` adapters or the Edge Functions. The only reason to adopt it was liking the library, and the one place where it pays off doesn't justify the cost. Effect is worth it at the I/O edges, where retry, timeouts and decoding untrusted JSON matter. In the client, a port of the NAS client fixed a real hang and decoded replies, but it added about 33 kB gzipped and brought in bugs that only Effect code has, while a 5-line plain fix covers the hang. In Edge Functions, the Supabase bundler packs the whole `effect` npm package, so the bundle is 13.5 MB compressed, probably over the 5 MB limit for our `--use-api` deploy, and cold boot goes from about 50 ms to about 300 ms. Getting around that means switching to Docker bundling or loading Effect from esm.sh, a CDN in the deploy path, and all of it would serve one function, `sync-media`. Every reviewer would also need to learn a second way of writing async code.

The evidence is in the map [Should Watchline adopt Effect?](https://github.com/ruslan-volkov/watchline/issues/252) and its tickets.

## Considered Options

- **Edge Functions only, starting with `sync-media`**: the best case, rejected because of the bundle size and the cold start above.
- **Effect Schema only, at the edges**: about 29 kB gzipped for decoding alone. A lighter schema library (Valibot, Zod Mini) gives the same gain for parsing untrusted JSON. That is its own decision, outside this ADR.
- **The client adapters**: ported and measured. Not worth it, as above.
- **The hooks and `packages/domain`**: nothing to gain. TanStack Query already handles retries, offline and failures, and the domain code is pure.

## If this is reopened

Reopen when an Edge Function needs retry, timeouts and decoding badly enough to pay the cost, or when the Edge bundler stops shipping the whole npm package. Start from what the map found:

- **Agent setup that worked:** agents read the installed package (`node_modules/effect/AGENTS.md`, searching `src` rather than opening files whole), with nothing vendored. A pointer line goes in AGENTS.md and a reviewer-checked `## Effect` section goes in CODING_STANDARDS.md: public signatures stay plain `Promise`s, mobile imports by path (`effect/Option`, since Metro doesn't tree-shake), and code uses the v4 names (`Result`, `Context.Service`). It cost about 15k tokens per task, and agents made few v3 mistakes.
- **Errors:** a plain `Error` subclass as the value in the error channel survives `runPromise`, so callers keep "fail by throwing" and `instanceof` checks.
- **`@effect/tsgo`:** found real issues. It needs a tsconfig with the `@effect/language-service` plugin, because this repo installs TypeScript as `typescript7`.
- **Edge Functions:** use a per-function `deno.json` with an exact `npm:effect` pin, a Jest test that checks the pin against `node_modules`, and `effect/` in jest-expo's `transformIgnorePatterns`. Have a human deploy a probe function to staging before relying on `--use-api`.

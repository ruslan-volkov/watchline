# PROTOTYPE: wayfinder ticket #288

Throwaway, never merged. Compares two ways an Edge Function can send an Error Report to PostHog:

- `proto-error-report-fetch`: a plain `fetch` to `/i/v0/e/` with an `$exception` event.
- `proto-error-report-sdk`: `posthog-node`'s `captureExceptionImmediate`.

Both throw the same masked error and keep to ADR 0030's allowlist. `?mode=none|bg|await` picks no send, a send in `EdgeRuntime.waitUntil`, or a send awaited before the response. The header `x-watchline-error-identity: granted` plus `?user=<id>` attaches a user id; anything else is anonymous.

Delete both functions from staging after the verdict.

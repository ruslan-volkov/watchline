# The Edge Functions keep their own copies of shared rules

The Edge Functions under `supabase/functions` need some of what `packages/domain` holds: the `notification_kind`, `media_type` and `media_run` enumerations today. They write their own copies instead of importing from `packages/domain`, so their code stays within `supabase/functions` and does not depend on the npm workspaces. The copies are short, so a migration that changes one of these enumerations, or a rule both sides apply, updates the Edge Function's copy in the same change.

The copies today also include the Catalogue function's response types (a copy of `MediaSummary` and `MediaDetails`), `timeline_item_kind`, and `MESSAGE_MAX_LENGTH`, which mirrors the check on `recommendations.message`. The `pages.ts` paging rule is a copy too (ADR 0017). So is the Language: `_shared/notify.ts` copies the `app_language` enumeration, and `_shared/messages.ts` copies the rule that picks a Media's title in a Language, falling back to French. The Notifications' French and English wording lives in `_shared/messages.ts` rather than in `@watchline/i18n`, for the same reason. The analytics consent header the apps send on an Edge Function call (`x-analytics-consent: yes|no`, ADR 0030) is written in `packages/client/src/analyticsConsent.ts` and read in `_shared/errorReport.ts`. `sync-media/decode.ts` copies `packages/client/src/decode.ts`, which turns a failed Valibot decode into the path and the expected type, never the value (ADR 0036). `_shared/uuid.ts` copies `packages/domain/src/uuid.ts`, the pattern of a UUID.

The other direction is allowed for a few modules: the apps import `sync-media`'s `fixtures.ts`, `freshness.ts` and the `CatalogueRef` type of `catalogue.ts` (ADR 0006, #127), and the mobile app imports `recommend-media/rules.ts` for its Recommendation and Nudge sheets. Both Deno and the apps' bundlers load these modules, so they hold data and pure functions, with type imports only.

**Amended: tests share one fake `fetch` the same way.** `_shared/fakeFetch.ts` imports nothing, and the tests in `apps/`, `packages/client` and `supabase/functions` all import it from there. It is the one place all three can reach, so there is no copy to keep in step. Only tests and other fakes may import it (`only-tests-import-fakes` in `.dependency-cruiser.cjs`).

**Amended: Jest compares the enumeration copies with `packages/domain/src/db.ts` (`scripts/enumCopies.test.ts`), and `MESSAGE_MAX_LENGTH` with the migrations (`scripts/databaseLimits.test.ts`).** The other copies above are still checked by nothing.

## Considered Options

- **Import from `packages/domain`**: one source of truth, but it ties the Edge Functions to the workspace layout for a handful of string unions.

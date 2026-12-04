# The Edge Functions keep their own copies of shared rules

The Edge Functions under `supabase/functions` need some of what `packages/domain` holds: the `notification_kind`, `media_type` and `media_run` enumerations today. They write their own copies instead of importing from `packages/domain`, so their code stays within `supabase/functions` and does not depend on the npm workspaces. The copies are short and checked by nothing, so a migration that changes one of these enumerations, or a rule both sides apply, updates the Edge Function's copy in the same change.

## Considered Options

- **Import from `packages/domain`**: one source of truth, but it ties the Edge Functions to the workspace layout for a handful of string unions.

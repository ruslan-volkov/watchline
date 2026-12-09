# A renamed patch key is refused, not aliased

When a field that `update_entry` edits is renamed, as `snoozed` became `paused` (migration 0047), builds already installed keep sending the old key. `update_entry` ignores keys it doesn't know, so on those builds the action would quietly do nothing. The migration that renames the field makes `update_entry` refuse the old key with a named error (`snoozed_is_now_paused`), so the app shows its error instead. Those builds also read the old column name, which is gone, so they show Paused entries as active until they are updated. We accept both costs: an error on Pause, and Paused entries shown as active, until people update.

## Considered Options

- **Accept both keys for a while, and add a read alias for the old column name**: old builds keep working, but the second word stays in the schema with no date to remove it, and the glossary's one name for one thing is lost.

-- Users who stopped watching something had no Status for it, so they set it Completed: their
-- Library counted it as finished, and Reopen had to guess which Completed entries were fake
-- drops (0026's later-Season rule). Dropped (GLOSSARY.md) is the Status for it.
--
-- The value has its own file because Postgres can't use an enum value in the transaction
-- that adds it, and each migration file runs in one transaction: 0030 uses it.
-- Rejected: a separate `dropped` boolean next to the Status, which would let an entry be
-- Watching and dropped at once.

alter type public.watch_status add value if not exists 'dropped';

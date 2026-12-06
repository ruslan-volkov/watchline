-- Activity is ordered by the last time a Friend actually watched something or changed a
-- Status (GLOSSARY.md: Activity), but the only clock on a Watch Entry was updated_at,
-- which every write bumps: editing a Rating or pausing then unpausing a title put it on
-- top as if it had just been watched (spec #71, ticket #82).
--
-- So each entry gets last_activity_at, kept by the database: a trigger on watch_entries
-- moves it to now() when the Status changes, and one on episode_progress when a Mark is
-- added or removed. Rating, notes (watch_entry_notes, 0020), Paused and dates leave it
-- alone. Triggers rather than the transition functions (set_status, mark_episodes,
-- unmark_episodes, 0031/0032) setting it themselves, so a future write path can't forget.
--
-- The Mark trigger is per statement, over the rows it inserted or deleted, so a Cascade of
-- many Marks updates its entry once. A Mark arriving with its entry in one transaction just
-- sets the same now() the new row already holds. Entries removed with their Marks
-- (on delete cascade) are gone before the trigger looks, so it updates nothing.
--
-- Existing entries start at their updated_at, their last write being the best guess there
-- is. The backfill runs with the updated_at trigger off, or every entry would look edited
-- just now and the user's own list, ordered by updated_at, would lose its order.
--
-- Rejected: the Activity query reading max(watched_at) from the Marks. watched_at is a
-- day, not an instant, and a Status change leaves no Mark.

-- ============ The column ============
alter table public.watch_entries add column last_activity_at timestamptz;

alter table public.watch_entries disable trigger watch_entries_set_updated_at;
update public.watch_entries set last_activity_at = updated_at;
alter table public.watch_entries enable trigger watch_entries_set_updated_at;

alter table public.watch_entries
  alter column last_activity_at set default now(),
  alter column last_activity_at set not null;

-- ============ A Status change ============
-- Trigger functions live in private (0011): not served by the Data API, never an RPC.
create function private.status_change_moves_last_activity()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.last_activity_at := now();
  return new;
end;
$$;

create trigger watch_entries_status_moves_last_activity
before update of status on public.watch_entries
for each row
when (old.status is distinct from new.status)
execute function private.status_change_moves_last_activity();

-- ============ A Mark or an Unmark ============
-- Runs as the writer: today only the transition functions, which run as their owner (0031).
create function private.marks_move_last_activity()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  update public.watch_entries e
     set last_activity_at = now()
   where e.id in (select m.entry_id from changed_marks m)
     and e.last_activity_at is distinct from now();
  return null;
end;
$$;

create trigger episode_progress_mark_moves_last_activity
after insert on public.episode_progress
referencing new table as changed_marks
for each statement
execute function private.marks_move_last_activity();

create trigger episode_progress_unmark_moves_last_activity
after delete on public.episode_progress
referencing old table as changed_marks
for each statement
execute function private.marks_move_last_activity();

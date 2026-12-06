-- Activity is ordered by the latest Mark or Status change, not any edit (GLOSSARY.md).
-- The only timestamp on watch_entries was updated_at, which every write bumps: editing a
-- Rating, or pausing then unpausing a title, put it at the top of a Friend's Activity as
-- if it had just been watched.
--
-- last_activity_at is the last time the owner Marked or Unmarked an Episode of the entry,
-- or changed its Status. Existing entries start at their updated_at, the best guess there
-- is; new ones at now(). Rating, notes (their own table since 0020), Paused and the dates
-- don't move it.
--
-- Triggers keep it, so it's right whatever writes the entry or its Marks: set_status,
-- mark_episodes, unmark_episodes today, and any path added later. The Mark triggers are
-- per statement, so a Cascade of many Marks, or an entry and its first Marks written in
-- one transaction, moves it once, to now(), the moment of that transaction. Only Marks
-- that were actually added or removed count: marking an Episode already Marked moves
-- nothing.
--
-- Rejected: setting it inside each write function, which a new write path could forget;
-- and computing it on read from the latest Mark, which misses Status changes and Unmarks
-- and costs a scan of episode_progress for every Activity row.

alter table public.watch_entries add column last_activity_at timestamptz;
-- The backfill is not an edit: with watch_entries_set_updated_at on, it would set every
-- entry's updated_at to the deploy time, and the owner's list, ordered by updated_at,
-- would lose its order.
alter table public.watch_entries disable trigger watch_entries_set_updated_at;
update public.watch_entries set last_activity_at = updated_at;
alter table public.watch_entries enable trigger watch_entries_set_updated_at;
alter table public.watch_entries
  alter column last_activity_at set default now(),
  alter column last_activity_at set not null;

-- ============ A Status change ============
create or replace function private.status_moves_last_activity()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.last_activity_at := now();
  return new;
end;
$$;

revoke execute on function private.status_moves_last_activity() from public, anon, authenticated;

create or replace trigger watch_entries_status_moves_last_activity
before update of status on public.watch_entries
for each row
when (old.status is distinct from new.status)
execute function private.status_moves_last_activity();

-- ============ A Mark or an Unmark ============
-- Security definer: whoever may write a Mark moves its entry's Activity, whatever grants
-- they hold on watch_entries.
create or replace function private.marks_move_last_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    update public.watch_entries e set last_activity_at = now()
     where e.id in (select m.entry_id from added m);
  else
    update public.watch_entries e set last_activity_at = now()
     where e.id in (select m.entry_id from removed m);
  end if;
  return null;
end;
$$;

revoke execute on function private.marks_move_last_activity() from public, anon, authenticated;

create or replace trigger episode_progress_mark_moves_last_activity
after insert on public.episode_progress
referencing new table as added
for each statement
execute function private.marks_move_last_activity();

create or replace trigger episode_progress_unmark_moves_last_activity
after delete on public.episode_progress
referencing old table as removed
for each statement
execute function private.marks_move_last_activity();

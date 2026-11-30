-- 0020 moved Rating notes into watch_entry_notes, so saving a Rating became two writes:
-- an upsert of the notes and an update of watch_entries. The client has no transactions
-- (CODING_STANDARDS.md, "Wrap related writes in one database function"): if the second
-- request failed, the notes stayed saved against the old Rating. A notes-only patch also
-- sent an empty update, and a notes change has to bump watch_entries.updated_at, which
-- orders the list.
--
-- One function takes the app's whole patch as jsonb, so a key that is absent is left
-- alone and a key set to null clears the column. It runs as the caller (security
-- invoker), so the RLS policies of 0001 and 0020 decide whose entry it may touch; a
-- caller who is not the owner updates no row and gets P0002 before any notes are written.
-- Rejected: one parameter per column. SQL cannot tell "not sent" from null, and the
-- rating sheet clears a Rating by sending null.
--
-- Returns nothing: an embed of watch_entry_notes on the RPC's result is read in the same
-- statement as the function, so it cannot see the notes the function just wrote. The
-- client reads the entry back in a second request.

create or replace function public.update_entry(p_entry_id uuid, p_patch jsonb)
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  -- Updates the row even when the patch only carries notes, so the
  -- watch_entries_set_updated_at trigger bumps updated_at.
  update public.watch_entries e set
    status      = case when p_patch ? 'status' then (p_patch ->> 'status')::public.watch_status else e.status end,
    rating      = case when p_patch ? 'rating' then (p_patch ->> 'rating')::numeric else e.rating end,
    started_at  = case when p_patch ? 'started_at' then (p_patch ->> 'started_at')::date else e.started_at end,
    finished_at = case when p_patch ? 'finished_at' then (p_patch ->> 'finished_at')::date else e.finished_at end,
    snoozed     = case when p_patch ? 'snoozed' then (p_patch ->> 'snoozed')::boolean else e.snoozed end
  where e.id = p_entry_id;

  if not found then
    raise exception 'watch entry % not found', p_entry_id using errcode = 'P0002';
  end if;

  if p_patch ? 'notes' then
    insert into public.watch_entry_notes (entry_id, notes)
    values (p_entry_id, p_patch ->> 'notes')
    on conflict (entry_id) do update set notes = excluded.notes;
  end if;
end;
$$;

revoke execute on function public.update_entry(uuid, jsonb) from public, anon;
grant execute on function public.update_entry(uuid, jsonb) to authenticated;

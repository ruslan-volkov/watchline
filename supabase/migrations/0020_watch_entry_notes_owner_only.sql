-- Rating notes are never part of Activity (GLOSSARY.md), but they lived on watch_entries,
-- and watch_entries_select_own_or_visible_friend (0011) hands Friends whole rows. The app
-- never showed a Friend's notes, yet any Friend could read them through the Data API.
-- RLS filters rows, not columns, so the notes have to live where only the owner reaches.
--
-- Rejected: a view over watch_entries without `notes` for Friends. Every Friend read path
-- would have to move to the view, and the base table would still return the column to
-- anyone the policy lets through, so privacy would rest on callers picking the right
-- relation. A separate owner-only table keeps the Friend paths unchanged (issue #36).

create table public.watch_entry_notes (
  entry_id uuid primary key references public.watch_entries (id) on delete cascade,
  notes text
);

alter table public.watch_entry_notes enable row level security;

-- Owner of the entry only, for every command. No Friend clause, on purpose.
create policy "watch_entry_notes_select_own" on public.watch_entry_notes
  for select using (
    exists (select 1 from public.watch_entries e where e.id = entry_id and e.user_id = auth.uid())
  );
create policy "watch_entry_notes_insert_own" on public.watch_entry_notes
  for insert with check (
    exists (select 1 from public.watch_entries e where e.id = entry_id and e.user_id = auth.uid())
  );
create policy "watch_entry_notes_update_own" on public.watch_entry_notes
  for update using (
    exists (select 1 from public.watch_entries e where e.id = entry_id and e.user_id = auth.uid())
  );

-- Revoke before granting (0015). The client upserts its notes; rows go away with their
-- entry through the cascade. No Edge Function reads notes, so service_role gets nothing.
revoke all on public.watch_entry_notes from anon, authenticated, service_role;
grant select, insert, update on public.watch_entry_notes to authenticated;

insert into public.watch_entry_notes (entry_id, notes)
select id, notes from public.watch_entries where notes is not null;

alter table public.watch_entries drop column notes;

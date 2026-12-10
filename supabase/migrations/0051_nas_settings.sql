-- Each NAS service's address, Quality Profile and default folder lived in AsyncStorage on
-- the device, so every new device, and the web app, meant setting the NAS up again. They now
-- follow the User (docs/adr/0001, GLOSSARY.md: NAS): one row per User and service.
--
-- The API key is not here, and no column may hold it: it grants full control of the user's
-- Radarr or Sonarr, so it is entered on each device and stays in that device's keychain.
-- Encrypting it in Vault was considered and rejected in the ADR: a breach of Watchline would
-- become a breach of every user's NAS.
--
-- A User reads and writes only their own rows. A Guest has no NAS (ADR 0007, as for
-- nas_webhook_tokens in 0041). The rows go with the profile on Delete Account.

create type public.arr_service as enum ('radarr', 'sonarr');

create table public.nas_settings (
  user_id uuid not null references public.profiles (id) on delete cascade,
  service public.arr_service not null,
  url text not null check (char_length(url) between 1 and 2048),
  -- Null until one is picked from what the NAS reports.
  quality_profile_id integer,
  root_folder_path text check (char_length(root_folder_path) <= 1024),
  primary key (user_id, service)
);

alter table public.nas_settings enable row level security;

create policy "nas_settings_select_own" on public.nas_settings
  for select to authenticated using (user_id = auth.uid());
create policy "nas_settings_insert_own" on public.nas_settings
  for insert to authenticated with check (user_id = auth.uid());
create policy "nas_settings_update_own" on public.nas_settings
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "nas_settings_delete_own" on public.nas_settings
  for delete to authenticated using (user_id = auth.uid());

create policy "nas_settings_no_guests" on public.nas_settings
  as restrictive for all to authenticated
  using (not private.is_guest()) with check (not private.is_guest());

-- Revoke before granting (0015). No Edge Function reads the table, so service_role gets
-- nothing.
revoke all on public.nas_settings from anon, authenticated, service_role;
grant select, insert, delete on public.nas_settings to authenticated;
-- Update on every column: the app saves with an upsert, and PostgREST's upsert sets every
-- column it sends, user_id and service included. The update policy's check keeps the row the
-- User's own.
grant update (user_id, service, url, quality_profile_id, root_folder_path)
  on public.nas_settings to authenticated;

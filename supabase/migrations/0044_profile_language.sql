-- A User's Language (GLOSSARY.md) lives on their profile, so it follows them to every
-- device, and Edge Functions and Supabase's emails can read it later (spec #164).
--
-- An enum, like theme_pref: the database refuses a Language Watchline doesn't speak, and
-- the generated types give the apps `"fr" | "en"`, the `Language` of @watchline/i18n. It is
-- named app_language because `language` is already a word of function definitions.
--
-- Existing profiles get `fr`: every User so far has read Watchline in French, so nobody's
-- app changes language under them. The column is added with that default, which fills
-- the existing rows without an update (no trigger fires), then the default becomes `en`
-- for any row the sign-up trigger doesn't write itself.
--
-- A new User's Language comes from the device or browser: the app derives it with the
-- default rule of @watchline/i18n and sends it in the sign-up metadata as `language`. The
-- metadata is whatever the caller sent, so handle_new_user keeps it only when it is `fr`
-- or `en`, and starts the User in English otherwise, the rule's own fallback. A Guest's
-- anonymous sign-in sends no metadata, so their row says `en`; they can't change it.
--
-- Who changes it: no new grant or policy. `authenticated` already holds UPDATE on the
-- whole table (0010), profiles_update_self (0001) limits it to the User's own row, and
-- profiles_update_no_guests (0041) refuses Guests. `anon` holds nothing on profiles
-- (0016), and service_role only SELECT (0010). A column-level grant was considered and
-- rejected: it would mean revoking the table-level UPDATE and listing every other column
-- the apps write.
--
-- `create or replace` keeps handle_new_user's grants from 0002 (no RPC exposure).

create type public.app_language as enum ('fr', 'en');

alter table public.profiles add column language public.app_language not null default 'fr';
alter table public.profiles alter column language set default 'en';

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  sent text := new.raw_user_meta_data ->> 'language';
begin
  insert into public.profiles (id, language)
  values (
    new.id,
    case when sent in ('fr', 'en') then sent::public.app_language else 'en' end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

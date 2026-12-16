-- A Username's length was a rule only the apps kept: the minimum is isLongEnoughUsername
-- in @watchline/domain, the maximum a maxLength on each Username field. Anyone signed in
-- can call the Data API directly, so a Username of one character, or of a thousand, could
-- be stored and then shown on every screen that names its User (#304).
--
-- The check holds the same bounds as @watchline/domain: MIN_USERNAME_LENGTH (2) and
-- MAX_USERNAME_LENGTH (24). Change both together. char_length counts code points, as
-- isLongEnoughUsername does; a field's maxLength counts UTF-16 code units, and a string
-- never has more code points than code units, so a Username the apps let through is never
-- too long here.
-- NULL stays allowed: a User has no Username until onboarding.
--
-- No backfill. A stored Username can only be too short or too long if someone bypassed
-- the apps, and shortening or renaming it for them would pick a Username they did not
-- choose (and could clash with another under profiles_username_lower_key). If a row
-- breaks the check, the migration fails as a whole and nothing changes; a person
-- decides what to do with that row first.
--
-- No grant or policy changes: profiles_update_self (0001) and profiles_update_no_guests
-- (0041) still decide who may write a Username.

alter table public.profiles
  add constraint profiles_username_length
  check (char_length(username) between 2 and 24);

-- A Username (GLOSSARY.md) is unique regardless of case, but nothing enforced it: two
-- Users could both be "marin" (or "marin" and "Marin"), so User Search showed two rows
-- that looked the same and « @marin te recommande … » could mean either one (#44).
--
-- The rule is a unique index on lower(username). Comparing a trimmed value would need the
-- index on lower(btrim(username)); the database refuses spaces at either end instead, so
-- the stored value is the one compared and the one shown. The apps already trim before
-- they save. Existing values are trimmed first, so the check can be added; there are no
-- real Users yet, so no Username already clashes with another and nobody is renamed.
--
-- A unique constraint can't be built on an expression, hence a unique index. NULL stays
-- allowed: a User has no Username until onboarding, and NULLs never clash.
--
-- No trigger fires on profiles, so the backfill changes only username.
--
-- No grant or policy changes: profiles_update_self (0001) and profiles_update_no_guests
-- (0041) still decide who may write a Username.

update public.profiles set username = btrim(username) where username <> btrim(username);

alter table public.profiles
  add constraint profiles_username_trimmed check (username = btrim(username));

create unique index profiles_username_lower_key on public.profiles (lower(username));

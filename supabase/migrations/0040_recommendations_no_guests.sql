-- A Guest (ADR 0007) holds `authenticated`, so the policies of 0014 would let them read
-- the Recommendations they are part of and mark one added, seen or Not for Me. A Guest
-- has no Friends, so today no row reaches them, but that is the friendship check doing
-- the Guest rule's work: one row written before the refusal, or a bug in the Friends
-- area, and they would be in. These restrictive policies refuse them outright, next to
-- the permissive ones, which don't change.
--
-- `for all`, though `authenticated` can only select and update these tables: if a later
-- migration grants more, the Guest stays out without anyone remembering to add a policy.
--
-- Sending and Nudging go through recommend-media as `service_role`, which bypasses RLS,
-- so that function refuses a Guest itself, by `is_anonymous` on the caller's user.
create policy "recommendations_no_guests" on public.recommendations
  as restrictive for all to authenticated
  using (not private.is_guest()) with check (not private.is_guest());

create policy "recommendation_inbox_no_guests" on public.recommendation_inbox
  as restrictive for all to authenticated
  using (not private.is_guest()) with check (not private.is_guest());

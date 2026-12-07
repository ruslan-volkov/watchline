# 03: Guests are refused sending Recommendations and Nudges

**What to build:** A Guest can't send a Recommendation or a Nudge (a Nudge is the same Recommendation sent again). Refusals are restrictive policies keyed on `is_guest()`; the existing policies and the nudge limits don't change.

Part of #108.

**Blocked by:** 01 (Guests exist locally and keep their own list)

**Status:** ready-for-agent

- [ ] A Guest is refused sending a Recommendation.
- [ ] A Guest is refused sending a Nudge.
- [ ] pgTAP: one test per refusal above, run as an anonymous JWT.
- [ ] Nothing runs against the hosted Supabase projects.

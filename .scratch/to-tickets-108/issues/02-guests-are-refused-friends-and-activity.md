# 02: Guests are refused Friends and Activity, and never appear in User Search

**What to build:** A Guest has no social life in Watchline. They can't send, accept or decline a Friend Request, can't read anyone's Activity, and never show up in anyone's User Search. Refusals are restrictive policies (`as restrictive`) keyed on `is_guest()`; the existing policies don't change. A Guest still reads their own Watch Entries and Marks.

Part of #108.

**Blocked by:** 01 (Guests exist locally and keep their own list)

**Status:** ready-for-agent

- [ ] A Guest is refused sending a Friend Request.
- [ ] A Guest is refused accepting and declining a Friend Request.
- [ ] A Guest reads no other user's Activity (Watch Entries or Marks), while still reading their own.
- [ ] `search_profiles` never returns a Guest.
- [ ] pgTAP: one test per refusal above, run as an anonymous JWT, plus one that a Guest's own reads still work.
- [ ] Nothing runs against the hosted Supabase projects.

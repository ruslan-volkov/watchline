# Reading and handling Feedback

**Feedback** is what a User or Guest writes on purpose about a problem or an idea (GLOSSARY.md).
It holds their own words and always names who sent it, so only the maintainer reads it, in each
hosted project's SQL editor. No app role can read it, and nothing reaches the public repository
unless you rewrite it yourself.

`0061_feedback.sql` stores it in `private.feedback`. The app sends it through
`public.send_feedback`, which allows 5 per account per rolling 24 hours, and 100 for all
Feedback sent as a Guest. Every Feedback is deleted 12 months after it was sent, handled or not,
by the daily `watchline-delete-old-feedback` job (`45 4 * * *`, UTC).

## The checklist

1. **Read the inbox.** Unhandled first, then newest first:

   ```sql
   select * from private.feedback_inbox;
   ```

   `reply_address` is the email a Guest typed, or the account's current email when a User agreed
   to a reply. It is null otherwise, and then you don't reply.
2. **Restate the gist in your own words.** Never paste the Feedback, or any part of it, into an
   agent, an issue or a chat. Write what is wrong or wanted as if you had found it yourself.
3. **Open an issue if it deserves one** (#408). The issue may say what happens, on which app,
   screen, app version and OS or browser, and what the person expected. It may not say who sent
   it: no name, email, sender id, Username, or a quote of their words, nor any detail that
   would identify them (their list, their friends, a title only they track).
4. **Mark it handled**, with the issue number if there is one:

   ```sql
   select private.handle_feedback(42, 512);  -- Feedback 42, issue #512
   select private.handle_feedback(42);       -- handled, no issue
   ```

   Called again, it replaces the number and keeps the first handled date. A mistake is undone
   with `select private.reopen_feedback(42);`, which clears both. Each one raises on an unknown id.
5. **Reply by hand only if they agreed**, which means only when `reply_address` is not null,
   from your own mailbox. Don't mention other Feedback or other people.
6. **Delete reply threads** within 12 months of their last message, or as soon as the person
   asks. If they ask for their Feedback to be erased too:

   ```sql
   select private.delete_feedback(42);
   ```

## Deleting a flood of Guest Feedback

To remove every Feedback sent as a Guest between two times, for example abuse:

```sql
delete from private.feedback
 where sent_as_guest
   and sent_at >= '2026-12-20 10:00+00'
   and sent_at <  '2026-12-20 14:00+00';
```

A Guest who has since signed up still counts as sent as a Guest here.

## When to add a CAPTCHA

There is none, and no IP is stored. Add Cloudflare Turnstile to the Guest's form once the Guest
cap (100 in 24 hours) has been reached on 2 days in any 30. The days on which it was reached in
the last 30:

```sql
select distinct date_trunc('day', f.sent_at) as day
  from private.feedback f
 where f.sent_as_guest
   and f.sent_at > now() - interval '30 days'
   and (select count(*) from private.feedback g
         where g.sent_as_guest
           and g.sent_at > f.sent_at - interval '24 hours'
           and g.sent_at <= f.sent_at) >= 100
 order by day;
```

Two or more rows means it's time.

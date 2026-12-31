# Handling a Report

A **Report** is a User telling you that another User breaks the rules (GLOSSARY.md). Apple's
review guideline 1.2 asks for a timely answer, so read each one within a day. Only you read
them, in each hosted project's SQL editor: no app role can, and the reported User is never told.

`0069_reports.sql` stores them in `private.reports`. The app sends one through
`public.send_report`, at most 5 per account per rolling 24 hours. A Guest can't send one or be
reported. Every Report is deleted 12 months after it was sent, handled or not, by the daily
`watchline-delete-old-reports` job (`50 4 * * *`, UTC), and with either account.

## Knowing one arrived

Each Report sends PostHog one `report_sent` event with its `reason` and `app_env`, and nothing
about either person or the explanation. Set the alert up once, by hand, in the production
PostHog project (see the alerts table in `docs/deployment.md`):

1. Product analytics → New insight → Trends: event `report_sent`, Total count, filtered to
   `app_env` = `production`, interval **Hour**. Save it as "Reports".
2. On the insight, Alerts → New alert: fires when the value is **above 0**, checked **hourly**,
   with **Check ongoing interval** on, so a Report sent this hour fires within the hour. Notify
   the account address.

That is the 4th of the free plan's 5 alerts.

## The checklist

1. **Read the queue.** Unhandled first, then newest first:

   ```sql
   select * from private.report_inbox;
   ```

   `reported_username` is the Username when the Report was sent, `reported_username_now` the one
   today. `recommendation_messages` are the messages of the Recommendations the reported User
   had sent the reporter, copied when the Report was sent, oldest first. `reported_avatar_url` is
   their current photo.

2. **Decide.** Look at what the Report points to: the Username, the photo, the messages. Never
   paste a Report, or any part of it, into an agent, an issue or a chat.
3. **Act**, with one of the steps below, or none when nothing breaks the rules.
4. **Mark it handled**:

   ```sql
   select private.handle_report(42);
   ```

   Called again, it keeps the first handled date. It raises on an unknown id. To erase a Report
   before its 12 months, for example sent by mistake: `select private.delete_report(42);`.

## Remove a photo

In Storage → `avatars`, open the folder named after the reported User's id and delete its files.
Then clear the link, so the app shows their initial instead:

```sql
update public.profiles set avatar_url = null where id = '<reported_id>';
```

## Change a Username

Give a neutral one; it must be unique regardless of case, 2 to 24 characters, no spaces at either
end:

```sql
update public.profiles set username = 'user-' || left(id::text, 8) where id = '<reported_id>';
```

They can pick another in Profile, so watch for the next Report.

## Delete an account

Do the same steps as Delete Account (ADR 0013), in this order:

1. In Storage → `avatars`, delete the folder named after their id.
2. Queue their PostHog erasure:

   ```sql
   select public.queue_analytics_erasure('<reported_id>');
   ```

3. In Authentication → Users, delete the user. Everything in Postgres goes with it, the Reports
   they sent and those about them included.

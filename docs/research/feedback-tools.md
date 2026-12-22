# Which tools can receive Feedback from both apps, for free?

Research for issue #404 (map #403). Vendor pages were read on **2026-12-22**; free tiers change often, so check the pricing pages again before building. This file gives facts and trade-offs only. The choice belongs to #406.

Read against `posthog-js` 1.467.2 and `posthog-react-native` 4.90.1, the installed versions. Nothing was signed up for, sent or prototyped. **Inference** marks a conclusion drawn from the docs or code rather than stated by them.

## Summary

|                             | PostHog event or API survey                    | PostHog Support ticket                                       | Table in our Supabase                   | Sentry User Feedback                      | Formbricks Cloud                                  |
| --------------------------- | ---------------------------------------------- | ------------------------------------------------------------ | --------------------------------------- | ----------------------------------------- | ------------------------------------------------- |
| Our own form, both apps     | Yes                                            | Web: yes, through the JS SDK. Mobile: nothing documented     | Yes                                     | Yes                                       | Yes, over HTTP                                    |
| New SDK / new CSP host      | No / no                                        | No / no for sending, but switches three web settings back on | No / no                                 | Yes / yes                                 | No / yes                                          |
| Screenshots                 | No                                             | Not documented for the widget API                            | Yes, private bucket                     | Yes, 1 GB                                 | Yes                                               |
| Reading and sorting         | Event list, or survey results                  | Inbox: status, priority, tags, search                        | Table Editor and SQL; we build the rest | Inbox: resolve, assign, spam, search      | Response list                                     |
| Email on a new one          | Through a Workflow                             | Built in                                                     | We build it                             | Built in                                  | Per-member notification (free plan not confirmed) |
| EU                          | Yes, already used                              | Yes, same project                                            | Depends on our project's region         | Yes, Frankfurt                            | Not confirmed for Free                            |
| Retention                   | 1 year                                         | Not stated                                                   | Ours to choose                          | **30 days**                               | Not stated for Free                               |
| Delete one person's         | By hand, in a weekly batch                     | By hand per ticket, final after 14 days                      | SQL, at once; can cascade               | Per item                                  | Per response, by API                              |
| Knows who is really sending | No                                             | Only with an HMAC from our server                            | **Yes**                                 | No                                        | No                                                |
| Free limit                  | 1M events, 1,500 survey responses a month      | No ticket cap                                                | 500 MB database, 1 GB files             | Feedback free; 1 GB attachments, one user | 100 responses a month                             |
| With statistics turned off  | Not through the current clients; yes over HTTP | Not tied to the opt-out in code                              | Yes                                     | Yes                                       | Yes                                               |

What separates them:

1. **Only Supabase knows the sender.** Every other option takes submissions with a public key that ships in the app, so a limit per User or Guest needs our own server in front.
2. **Screenshots rule out PostHog events and surveys** unless the image is stored elsewhere.
3. **Supabase has no inbox and no email**; both are ours to build. PostHog Support and Sentry have both.
4. **Sentry deletes Feedback after 30 days** on the free plan.
5. **A mix is possible:** write to Supabase, then announce the new row by email or with a PostHog event that carries no text.

## PostHog: a plain event or an API survey

**Submitting.**

- A survey response is just a `survey sent` event. PostHog's docs say "you could capture events from anywhere" and show a hard-coded form calling `posthog.capture("survey sent", { $survey_id, … })` ([custom surveys](https://posthog.com/docs/surveys/implementing-custom-surveys)).
- The same page says custom surveys are "currently supported only with the JavaScript Web SDK". React Native has `getSurveys()` and `capture()` in the installed SDK, so sending the event by hand should work there (**inference, untested**).
- The web allows `https://eu.i.posthog.com` already, so no CSP change is needed (`apps/web/vercel.json`, `apps/web/index.html`).
- An API survey adds, over a plain event: a results page with filters, archiving and CSV export ([results](https://posthog.com/docs/surveys/viewing-results), [Surveys docs](https://posthog.com/docs/surveys/llms-full.txt)), and one-click notifications. The free plan allows **one question per survey**: "You must subscribe to surveys to add multiple questions" ([creating surveys](https://posthog.com/docs/surveys/creating-surveys)). A type or a contact email would travel as extra event properties.

**Screenshots.** No survey question type takes a file ([question types](https://posthog.com/docs/surveys/creating-surveys)), and events over 1 MB are discarded ([ingestion warnings](https://posthog.com/docs/data/ingestion-warnings)).

**Reading and email.**

- Neither events nor responses have a status such as new or done.
- Survey notifications go to Slack, Discord, Teams or a webhook, not email ([destinations](https://posthog.com/docs/surveys/webhook)).
- A Workflow can start on an event and has an email step ([Workflows](https://posthog.com/docs/workflows/llms-full.txt)), with 10,000 emails a month free ([pricing](https://posthog.com/pricing)). Without our own domain, the "test sender" emails members of the PostHog organisation only, up to 1,000 a day; PostHog says it is for tests, "not for real traffic" ([test sender](https://posthog.com/docs/workflows/email/test-sender)).

**EU, retention, deletion.**

- It would live in the EU project we use now. The free plan keeps events for 1 year and can't change that ([events retention](https://posthog.com/docs/data/events-retention)).
- Deleting a person can delete their events too (`delete_events=true`). Events go in a weekly batch, usually at the weekend. Deleting chosen events needs a request that "PostHog reviews" first ([data deletion](https://posthog.com/docs/privacy/data-deletion)).
- Feedback sent without an id, such as a Guest's, can't be found by person.

**Spam.** The endpoint is public and takes the project token that ships in both apps ([capture API](https://posthog.com/docs/api/capture)). Anyone can post, under any id. No per-sender limit is documented.

**Limits.** 1,000,000 events and 1,500 survey responses a month. Past a limit PostHog stops ingesting that product's data and doesn't store it ([pricing](https://posthog.com/pricing)). Flooding events would therefore also cost us analytics (**inference**).

**With statistics turned off.**

- Mobile: `capture()` drops everything once opted out (`@posthog/core/dist/posthog-core-stateless.js`, lines 662 and 685).
- Web: our `before_send` drops every event but `$exception` while the box is off (`apps/web/src/lib/posthogConfig.ts`).
- A direct `POST` to `/i/v0/e/` avoids both. Our Edge Functions already send Error Reports this way (`supabase/functions/_shared/errorReport.ts`).
- Ad blockers block known analytics domains ([proxy docs](https://posthog.com/docs/advanced/proxy)), so some web Feedback would fail to send. The form could show the error if it checks the HTTP reply; `capture()` gives none.

**Conflict with an ADR.** ADR 0021 says PostHog never receives what a person wrote. Any PostHog option that carries the message needs that ADR amended.

## PostHog Support (tickets)

Not named in the ticket, but it is in the PostHog project we already have, and is closer to Feedback than surveys are. In the SDK it is `posthog.conversations`.

- **Submitting, web:** `sendMessage(message, { name, email }, newTicket)` creates a ticket from our own form, with the widget turned off ([JavaScript API](https://posthog.com/docs/support/javascript-api)). In 1.467.2 this needs remote config and an extra bundle. `posthogConfig.ts` blocks both today through `disable_conversations`, `disable_external_dependency_loading` and `advanced_disable_flags`, and the CSP allows no PostHog script host. The npm package ships `dist/conversations.js`, so bundling it might avoid the script host (**untested**). Remote config is fetched from PostHog's assets host, which the CSP doesn't list either.
- **Submitting, mobile:** `posthog-react-native` 4.90.1 has no conversations API. The web SDK posts to `/api/conversations/v1/widget/message` with a public token, so a direct call may work, but that endpoint isn't documented for the purpose (**untested**).
- **From our server:** the documented compose API starts an _email_ ticket that writes to the customer. It needs a verified sending domain and a personal API key ([Support docs](https://posthog.com/docs/support/email)).
- **Screenshots:** documented for email, Slack and Teams tickets, not for the widget or its API. The 1.467.2 bundle has no attachment code.
- **Reading and email:** an inbox with status, priority, tags, assignee, snooze, search and saved views ([inbox](https://posthog.com/docs/support/inbox)). New tickets can email chosen team members, with a preview of the message ([widget](https://posthog.com/docs/support/widget)).
- **Deletion:** one ticket at a time by hand. It disappears at once and is deleted for good 14 days later, attachments and events included ([inbox](https://posthog.com/docs/support/inbox)). Retention isn't stated.
- **Spam:** 30 requests a minute per browser session or IP, and 3,600 an hour per project ([Support pricing](https://posthog.com/docs/support/pricing)). `setIdentity` can prove the sender with an HMAC computed on our server.
- **Price:** the inbox, widget and channels are free, with "no ticket cap and no per-seat charge" ([Support pricing](https://posthog.com/docs/support/pricing)).
- **With statistics turned off:** the code checks the opt-out only in cookieless mode, which we don't use (`posthog-conversations.js`, line 147), and `before_send` handles events, not these calls. Ad blockers and ADR 0021 apply as above.

## A table in our own Supabase project

**Submitting.** Both apps already have the client, the session and the CSP entry. A User and a Guest both hold a real session, so a row can carry a verified `user_id`. A Guest gets whatever `authenticated` gets unless a policy refuses them (ADR 0007), so Guests can be allowed on purpose, and `is_anonymous` can mark their rows.

**Screenshots.**

- Storage has private buckets, with a file size and MIME type limit per bucket ([creating buckets](https://supabase.com/docs/guides/storage/buckets/creating-buckets)). The free plan caps a file at 50 MB ([file limits](https://supabase.com/docs/guides/storage/uploads/file-limits)).
- The web CSP's `img-src` has no `blob:` or `data:`, so previewing a chosen screenshot in the form needs a CSP change, whichever tool is used.

**Reading and email.**

- The maintainer reads it in the dashboard's Table Editor or with SQL. A status column, a saved query or an admin page is ours to add.
- A Database Webhook can call an Edge Function on every insert, without slowing the insert ([webhooks](https://supabase.com/docs/guides/database/webhooks)). Its docs mention no retries, and replies are kept 6 hours ([pg_net](https://supabase.com/docs/guides/database/extensions/pg_net)). A lost email loses no Feedback, since the row is already stored.
- Supabase doesn't send this email itself. Its own mailer is for Auth, at 2 messages an hour ([Auth SMTP](https://supabase.com/docs/guides/auth/auth-smtp)). Edge Functions can't reach ports 25 or 587 ([limits](https://supabase.com/docs/guides/functions/limits)), so it takes an HTTP email service.
- Supabase's example uses Resend ([guide](https://supabase.com/docs/guides/functions/examples/send-emails)): free for 100 emails a day and 3,000 a month ([pricing](https://resend.com/pricing)). Without a verified domain it sends only to the account's own address ([errors](https://resend.com/docs/api-reference/errors)), which is enough to alert one maintainer.
- With no new account: the Edge Function could send PostHog an event with no text in it, and a Workflow could email the maintainer (**inference, untested**). This keeps ADR 0021 intact.

**EU, retention, deletion.**

- Data sits in the region chosen for the project, which can't be changed later ([regions](https://supabase.com/docs/guides/platform/regions)). The repo doesn't record ours: **check the dashboard**.
- Retention is ours to set, for example with `pg_cron`, which the project already uses.
- One person's rows can be deleted at once, or by `on delete cascade` with the account. With a cascade, the 30-day Guest cleanup deletes Guests' Feedback too; keeping it means `on delete set null` or no foreign key.
- **Files don't cascade, and can block the account's deletion:** "You cannot delete a user if they are the owner of any objects in Supabase Storage" ([managing user data](https://supabase.com/docs/guides/auth/managing-user-data)). Migration `0043` deletes inactive Guests in SQL and relies on Storage holding "nothing of theirs". Guest screenshots would break that assumption. `delete-account` would also have to remove a User's screenshots, as it does the Avatar.
- The free plan has no automatic backups ([pricing](https://supabase.com/pricing)).

**Spam.**

- The strongest controls here, all ours to write: length checks, a limit per `user_id` in a policy or function, and a limit per IP in an Edge Function. `0058_catalogue_rate_limit.sql` already does the last one.
- A per-account limit alone is weak against Guests, since a new Guest costs one request. Supabase allows 30 anonymous sign-ins an hour per IP by default ([anonymous sign-ins](https://supabase.com/docs/guides/auth/auth-anonymous)), so a limit per account needs one per IP or an overall cap beside it.
- An Edge Function sees the IP. A Data API pre-request function can too, but it doesn't cover Storage ([securing the API](https://supabase.com/docs/guides/api/securing-your-api)), so uploads need their own limit.

**Limits.** 500 MB of database, 1 GB of files, 5 GB of egress, 500,000 function calls a month, and a pause after a week without activity ([pricing](https://supabase.com/pricing)). Text is negligible: 10,000 messages of 2 KB take about 20 MB. Screenshots share the 1 GB with Avatars: 1,000 at 500 KB take about half. After a notice and a grace period, going over can bring `402` errors or a read-only database for **every project in the organisation** ([fair use](https://supabase.com/docs/guides/platform/billing-faq#fair-use-policy)). So spam that fills Storage could take the whole app down, where in a separate tool it would only lose Feedback.

**With statistics turned off.** Unaffected: this isn't analytics.

## Dedicated tools

### Sentry User Feedback

- **Submitting:** `Sentry.captureFeedback({ name, email, message }, { attachments })` works from our own form on [web](https://docs.sentry.io/platforms/javascript/user-feedback/) and [React Native](https://docs.sentry.io/platforms/react-native/user-feedback/). It means adding `@sentry/react` and `@sentry/react-native`, a second error SDK beside PostHog's (ADR 0033 rejected Sentry for errors), and a CSP entry for its ingest host. The plain HTTP endpoint is [deprecated](https://docs.sentry.io/api/projects/submit-user-feedback/). Messages stop at 4,096 characters ([SDK spec](https://develop.sentry.dev/sdk/telemetry/feedbacks/)).
- **Screenshots:** yes. Every plan includes 1 GB of attachments, about 2,500 screenshots ([User Feedback](https://sentry.io/for/user-feedback/)).
- **Reading and email:** an inbox with resolve, assign, spam and search, and an alert for each new item ([docs](https://docs.sentry.io/product/user-feedback/)). The free plan has email alerts, **one user**, and no API or third-party integrations ([pricing](https://sentry.io/pricing/)).
- **EU, retention, deletion:** Frankfurt, chosen when the organisation is created; account and settings data may stay in the US ([location](https://docs.sentry.io/organization/data-storage-location/)). **Feedback and attachments are kept 30 days** on the free plan ([retention](https://docs.sentry.io/security-legal-pii/security/data-retention-periods/)). Sentry has an [API to delete an issue](https://docs.sentry.io/api/events/remove-an-issue/), but no way to delete everything from one person was found, and the pricing page lists the API as not included.
- **Spam:** an LLM moves likely spam to a folder and skips its alerts, if generative AI features are on ([docs](https://docs.sentry.io/product/user-feedback/)). The key is public.
- **Limits:** feedback is in every plan "at no additional cost"; screenshots use the attachment quota ([User Feedback](https://sentry.io/for/user-feedback/)). Events and attachments over quota are refused ([quotas](https://docs.sentry.io/pricing/quotas/)).
- **With statistics turned off:** separate from PostHog's opt-out, so it works.

### Formbricks Cloud

- **Submitting:** a public client API, `POST /api/v2/client/{workspaceId}/responses`, needs no SDK ([docs](https://formbricks.com/docs/api-v2-reference/client-api--response/create-response)). The web would need its host in the CSP.
- **Screenshots:** private uploads through a signed URL ([docs](https://formbricks.com/docs/api-v2-reference/client-api--file-upload/upload-private-file)); file uploads are in the free plan.
- **Free plan:** **100 responses a month**, one workspace, API and webhooks. Past 100 you see a warning, and "your surveys keep collecting responses" ([billing](https://formbricks.com/docs/platform/cloud-billing)). A Formbricks blog post says 250; the billing docs were taken as right.
- **Reading and email:** a response list per survey. An email to subscribed members when a response completes exists ([email inventory](https://formbricks.com/docs/development/technical-handbook/email-sending)), but nothing says whether Free includes it. "Email follow-ups" are paid.
- **EU, retention, deletion:** the docs mention an EU Cloud, but its region and whether Free runs there were not confirmed. Data retention settings belong to a plan sold by sales. Responses are [deleted by id](https://formbricks.com/docs/api-reference/management-api--response/delete-response).
- **Spam:** reCAPTCHA protection is paid, and [not available on the EU Cloud](https://formbricks.com/docs/surveys/general-features/spam-protection). The client API allows 100 responses and 5 uploads a minute per IP ([rate limits](https://formbricks.com/docs/self-hosting/configuration/rate-limiting), written for self-hosting).
- **With statistics turned off:** works.

### Expo Observe feedback: ruled out

`Observe.reportFeedback` is a headless API made for a custom form, but it is Android and iOS only, in preview, takes no attachments in its docs, and deletes feedback after 90 days ([docs](https://docs.expo.dev/eas/observe/feedback/)). It can't serve the web app.

## Not verified

- The region of our hosted Supabase projects.
- Whether PostHog's Support message endpoint can be called from React Native, or the web bundle shipped from our own origin.
- How long PostHog keeps Support tickets.
- Whether a PostHog Workflow reliably emails the maintainer on an event, from the test sender.
- Whether deleting a Guest in SQL, as `0043` does, fails when they own Storage objects. Supabase's warning doesn't say which way of deleting it means.
- Formbricks Cloud's region, and its notifications on the free plan.
- Where Resend stores email content. An alert that quotes the message puts a copy there for 30 days; one that only links to the row doesn't.

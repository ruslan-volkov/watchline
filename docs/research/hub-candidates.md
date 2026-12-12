# Which tools can act as the hub, on free tiers?

Research for issue #266 (map #265). Findings dated **2026-12-12**: vendor pages were read on that day. Free tiers change often, so check the pricing pages again before deciding.

Context checked in the repo: `apps/mobile/package.json` pins `expo ~58.1.1` (not SDK 54) and `posthog-react-native ^4.85.0`. PostHog's host defaults to `https://eu.i.posthog.com` (`apps/mobile/src/lib/analytics.ts`). ADR 0021 is on the `remove-code-comments` branch and is not on `master` yet.

## Summary

|                                             | PostHog (installed)                                                 | Sentry                                                | Grafana Cloud                                          | Better Stack                |
| ------------------------------------------- | ------------------------------------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------ | --------------------------- |
| RN / Expo errors                            | Yes. JS autocapture, plus native crashes through an optional plugin | Best. First-class Expo config plugin, EAS source maps | Weak. Faro RN SDK is experimental and Expo is untested | Not checked in depth        |
| Vite web errors                             | Yes (`posthog-js`)                                                  | Yes                                                   | Yes (Faro web)                                         | Yes                         |
| Deno Edge Functions                         | Possible, but no official guide                                     | Supabase documents `npm:@sentry/deno`                 | Through OTLP                                           | Through OTLP or logs        |
| Supabase metrics endpoint (load, DB health) | No Prometheus scrape                                                | No                                                    | **Yes**. One-click Supabase integration                | Metrics ingest, not checked |
| Supabase Postgres data (user counts)        | Yes. Supabase/Postgres source, 1M rows/month free                   | No                                                    | Yes. Postgres data source                              | No                          |
| Email alerts                                | 5 alerts total, checked hourly at the fastest                       | Yes. Issue alerts by email                            | Yes. Up to 500 alert rules                             | Yes                         |
| EU hosting                                  | Yes (EU cloud)                                                      | Yes (Frankfurt)                                       | Yes (EU region)                                        | Default is EU               |
| Free-tier fit for prod + staging            | 1 project, so environments are split by property                    | Many projects, 1 user, 5k errors                      | 1 stack                                                | 10 monitors                 |
| Over quota                                  | Data dropped, no charge                                             | Events not accepted                                   | Discarded, no charge (community answer)                | Not stated                  |

**Recommendation:** make **PostHog** the hub, because it is already installed, already in the EU, and covers users and errors with large free quotas. Keep **Grafana Cloud Free** (or Supabase's own dashboard) as the only other source, for Supabase load and limits, because PostHog can't scrape the Supabase metrics endpoint. Sentry has the best crash tooling, but its free plan (5k errors, 1 user, 30-day lookback) adds a third tool without covering users or load. Issue #269 makes the final call.

## PostHog

- **Free quotas (per organisation, monthly):** 1,000,000 analytics events, 100,000 exceptions, 10 GB logs, 1,000,000 data-warehouse source rows, 5,000 replays (2,500 mobile), 10,000 emails, and 10,000 destination trigger events. The free plan also has **1 project**, 1-year retention and unlimited team members. Source: https://posthog.com/pricing
- **Over quota:** on the free plan, "any additional events are permanently dropped" and feature flags return a `quota_limited` response (PostHog pricing FAQ, https://posthog.com/pricing, and https://posthog.com/docs/feature-flags/cutting-costs). Owners get emails at 80% and 100% of the free allotment: https://posthog.com/docs/billing/limits-alerts
- **Prod and staging:** with one project on the free plan, staging has to share production's project. They're kept apart by a property, the way ADR 0021 already tags `app_env: development`. Every event and exception from both counts against one quota.
- **RN / Expo errors:** `errorTracking.autocapture` covers `uncaughtExceptions`, `unhandledRejections` and `console`. Native iOS and Android crashes need `nativeCrashes: true` plus `@posthog/react-native-plugin` and uploaded native symbols. Plugin 3.0 needs `posthog-react-native` ≥ 4.88.4 (the repo pins ^4.85.0), RN ≥ 0.75, iOS 15+ and Xcode 26+. Remote error-tracking configuration needs SDK ≥ 4.35.0. The Expo config plugin has an `uploadNativeSymbols` build phase. Source: https://posthog.com/docs/error-tracking/installation/react-native
- **Web:** `posthog-js` exception autocapture. Burst protection is on by default: 10 exceptions of a type per 10 seconds, then 1 every 10 seconds. Per-project and per-issue rate limits and suppression rules drop exceptions before billing. Source: https://posthog.com/docs/error-tracking/pricing
- **Edge Functions (Deno):** there is no official PostHog guide for Deno or Supabase. `posthog-node` has `captureExceptionImmediate` for short-lived functions (https://posthog.com/docs/references/posthog-node). A community report says default retries made flushes slow inside the Supabase edge runtime. **Unverified: prototype this before relying on it.**
- **Supabase data:** the Supabase and Postgres sources sync chosen tables into the warehouse, so they can be queried with SQL insights. Change data capture needs a direct connection, which means Supabase's IPv4 add-on; the session pooler works for full re-syncs. Sources: https://posthog.com/data-pipelines/sources/supabase and https://posthog.com/tutorials/supabase-query. There's no Prometheus scrape, so DB CPU, connections and disk don't arrive this way. Whether a synced view could carry `pg_database_size` against the free 500 MB limit is unverified.
- **Logs:** an OpenTelemetry-native store with 10 GB free. Any OTLP client can send to it, and alerts can be set on logs. Source: https://posthog.com/docs/logs. Supabase log drains, the only way to push Supabase's own logs out, are paid-plan only and don't list PostHog (see below).
- **Alerts:** you can alert on trends, funnels and SQL insights, using thresholds, relative changes or anomaly detection. Delivery goes to email, Slack, webhooks and others. The **free tier allows 5 alerts in total**. Real-time checks need Scale or Enterprise and 15-minute checks need Boost, so free alerts are checked **hourly at the fastest**. Source: https://posthog.com/docs/alerts. Error-tracking "issue created or reopened" and spike alerts go to Slack, Discord, Teams or a webhook, while email is listed only for trend alerts on `$exception`. Source: https://posthog.com/docs/error-tracking/alerts. Routing issue alerts to email through Workflows (10,000 free emails) is unverified.
- **EU:** already in use (`eu.i.posthog.com`).

## Sentry

- **Developer (free) plan:** 5,000 errors, 5M spans, 50 replays, 5 GB logs, 1 cron monitor, 1 uptime monitor and 1 GB attachments. It has **one user**, a 30-day lookback, email alerts and 10 custom dashboards. API access, third-party integrations and a maximum spend threshold are not included. Source: https://sentry.io/pricing/
- **Over quota:** "Events and attachments that exceed your quota will not be accepted" (https://docs.sentry.io/pricing/quotas/). Developer users who want more volume must upgrade (https://docs.sentry.io/pricing/).
- **Expo:** `@sentry/react-native` with the `@sentry/react-native/expo` config plugin and `getSentryExpoConfig` in Metro (Debug IDs). Expo SDK 50+ is supported. Source maps upload automatically on native and EAS builds when `SENTRY_AUTH_TOKEN` is set. After `eas update`, they are uploaded manually. Source: https://docs.sentry.io/platforms/react-native/manual-setup/expo/
- **Deno Edge Functions:** Supabase documents `npm:@sentry/deno` with `captureException` and then `await Sentry.flush(2000)`. `Deno.serve` isn't instrumented, so scope is shared across requests unless `withScope` is used. Region and execution id are added as tags. Source: https://supabase.com/docs/guides/functions/examples/sentry-monitoring
- **Supabase data:** Sentry has no Prometheus or Postgres import. Supabase log drains can send to Sentry Logs, but only on paid Supabase plans.
- **EU:** Frankfurt is offered. The region is fixed when the organisation is created. Source: https://docs.sentry.io/organization/data-storage-location/
- **Fit:** it covers only errors. Users and limits would still sit elsewhere, so it can't be the single hub.

## Grafana Cloud

- **Free tier:** 10,000 active metric series, 50 GB each of logs, traces and profiles, 14-day retention, 3 active users, 50,000 Frontend Observability sessions, and 100k API synthetic checks. "No charges ever." Source: https://grafana.com/pricing/
- **Stacks:** the free plan is limited to **1 stack**, with dashboards and folders hard-capped at 1,000 each. You choose a US or EU region when you create the stack. Sources: https://grafana.com/docs/grafana-cloud/platform/pricing-and-usage/stack-plans/ and https://grafana.com/docs/grafana-cloud/cost-management-and-billing/understand-your-invoice/usage-limits/
- **Over quota:** the official docs don't say. Grafana community answers say usage over the free limits is discarded and never billed (https://community.grafana.com/t/what-happens-when-my-usage-exceed-the-free-plan-limitations/102795). **Unverified against a first-party source.**
- **Supabase:** the one-click Supabase integration scrapes the Metrics API. Several scrape jobs can share one stack, so name each one by environment. It installs a "Supabase Project" dashboard. Source: https://grafana.com/docs/grafana-cloud/monitor-infrastructure/integrations/integration-reference/integration-supabase/. Supabase says the endpoint has about 200 series, is scraped once a minute, is in beta, and the Grafana Cloud route "works on Free + Pro tiers". Source: https://supabase.com/docs/guides/telemetry/metrics. Two projects come to about 400 of the 10,000 series.
- **RN / Expo errors:** `@grafana/faro-react-native` is still labelled "an experimental port". Its own open issue says Expo, EAS and OTA behaviour is unknown. Source: https://github.com/grafana/faro-react-native-sdk/issues/225. Web Faro is mature.
- **Alerts:** Grafana-managed rules can send to an email contact point, and the free plan allows up to 500 rules (https://grafana.com/docs/grafana/latest/alerting/). This is the strongest choice for threshold alerts on DB load and limits.
- **Fit:** best for load and limits, weakest for mobile crashes, and no product analytics.

## Better Stack (the other free candidate considered)

- **Free:** 10 monitors and heartbeats, 1 status page, 3 GB logs and 3 GB traces kept for 3 days, 30 GB metrics, 100,000 exceptions, 5,000 replays, Slack and email alerts. Data is stored "by default" in EU regions. Over-quota behaviour isn't stated. Source: https://betterstack.com/pricing
- **Fit:** uptime and heartbeat monitors would be useful for `sync-media` and `daily-digest`, but it adds nothing for users that PostHog doesn't already have. Its 3-day retention is short. It wasn't researched further.

## Supabase facts that bound every candidate

These belong to #267 and are listed here only because they limit the hub choice.

- The Metrics API is available to Grafana Cloud on the Free plan. The direct endpoint uses HTTP Basic auth with `service_role` and a Secret key. Source: https://supabase.com/docs/guides/telemetry/metrics
- Log drains (Datadog, Loki, Sentry, HTTP, OTLP, S3, Axiom and others, but not PostHog) are "only available for customers on Pro, Team and Enterprise Plans". Source: https://supabase.com/docs/guides/telemetry/log-drains. On the free plan, Edge Function errors can reach a hub only if the function code sends them.

## What PostHog already covers

- **Users:** yes. Mobile has full analytics, while the web sends only `signed_up` (map #265).
- **Mobile errors:** they would need error-tracking autocapture turned on and source maps uploaded. That's a config change in the existing SDK, not a new tool. Native crashes also need the plugin and an SDK bump to ≥ 4.88.4.
- **Web errors:** they need `posthog-js` exception capture in `apps/web`.
- **Edge Functions:** not covered. This is the main build risk on the PostHog route.
- **Load and free-tier limits:** not covered. PostHog can't read the Supabase Metrics API, so Grafana Cloud Free or the Supabase dashboard has to cover them.
- **Alerts:** email is possible, but only 5 alerts in total, checked hourly, on the free plan.

## Open points worth a check before deciding

1. Does `posthog-node` or the raw capture API work cleanly inside the Supabase Deno runtime, and does flushing stay fast?
2. Can a PostHog Workflow send an email on a new error-tracking issue, or is a trend alert on `$exception` the only email path?
3. Does Grafana Cloud Free drop or block data over quota? A first-party statement is still missing.
4. Will 5 PostHog alerts be enough for the conditions #270 will list?

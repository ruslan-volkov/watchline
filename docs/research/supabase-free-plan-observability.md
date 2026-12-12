# What the free Supabase plan gives an outside hub, and what it already alerts on

Research for [#267](https://github.com/ruslan-volkov/watchline/issues/267), part of the map [#265](https://github.com/ruslan-volkov/watchline/issues/265) "See what's happening in production from one place". Written 2026-12-12 from Supabase's own docs (read in the `supabase/supabase` repo, `apps/docs/content/`), the pricing page and its data file (`packages/shared-data/pricing.ts`, last changed 2026-11-19), and the Management API's OpenAPI spec (`https://api.supabase.com/api/v1-json`, fetched 2026-12-12). Nothing was run against the hosted projects.

Both projects, production and staging, sit on the Free plan, so every answer below applies to both. The one difference is pausing: staging is the one likely to go quiet for a week.

## Verdict

- **Metrics endpoint: probably usable, but contested.** The docs say "Every Supabase project exposes" a Prometheus endpoint, while the pricing table marks "Metrics endpoint" as _Not included_ on Free. It covers the database only (CPU, memory, disk, WAL, connections, queries), not users, requests or Edge Function errors. One `curl` against each project settles whether Free gets it.
- **Log drains: paid only.** They need Pro or above, at $60 per drain per month.
- **Logs can still leave the project, by pulling.** The Management API's logs endpoint runs ClickHouse SQL over every log source, including API gateway, PostgREST, Auth, Postgres and both Edge Function sources. Each query covers at most 24 hours, and Free keeps logs for 1 day, so a hub has to poll at least daily or the logs are lost.
- **Usage figures: partly.** Request counts per service, Edge Function stats, database size (from metrics) and user counts (from SQL) can be fetched. The org-level quota figures, such as egress, MAU against 50,000 and the percentage of each quota used, have no public API. They show only on the dashboard's usage page and in emails.
- **A paused project exports nothing useful.** Its Management API status (`INACTIVE`) is the only signal. The docs don't say what the metrics and logs endpoints return while paused.
- **Supabase already sends these emails:** a quota-exceeded notice to the **billing email address**, a pause warning about a week ahead and a confirmation once paused (both to the **project owner**), weekly Security Advisor summaries and RLS-disabled alerts (to **owners**). Platform Webhooks also emit `v1.project.paused` and status-change events, but only for organisations on an early-access allowlist.

## 1. The Prometheus metrics endpoint

**Free-plan availability is contradictory.**

- The docs say: "Every Supabase project exposes a Prometheus-compatible **Metrics API** endpoint that surfaces ~200 Postgres performance and health series" (`guides/observability/metrics.mdx`). The launch post says the same thing: "Every Supabase project has a metrics endpoint" (`apps/www/_blog/2025-12-16-metrics-api-observability.mdx`). Neither mentions a plan restriction.
- The pricing comparison table, under "Platform Security and Compliance", says otherwise: `Metrics endpoint | Not included | Included | Included | Included` (Free, Pro, Team, Enterprise). Its source is `packages/shared-data/pricing.ts`, key `security.metricsEndpoint`, `free: false` ([supabase.com/pricing](https://supabase.com/pricing)).
- The Management API's list of organisation entitlements has no metrics key. Its only observability key is `observability.dashboard_advanced_metrics` (OpenAPI spec, `V1ListEntitlementsResponse`).

**To settle it:** run the `curl` below once against each project. A 200 response with Prometheus text means Free has it. A 401 or 403 with a valid key means it doesn't.

**Status:** "The Metrics API is currently in beta. Metric names and labels might evolve" (`metrics.mdx`).

**Two ways to scrape it** (`_partials/metrics_access.mdx`):

| Route                                  | URL                                                                      | Auth                                                                                                                                                                                                                                                    |
| -------------------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Direct                                 | `https://<ref>.supabase.co/customer/v1/privileged/metrics`               | HTTP Basic: username `service_role`, password a Secret API key (`sb_secret_…`) or the legacy `service_role` key. "Access tokens don't work on it."                                                                                                      |
| Management API (preferred by the docs) | `https://api.supabase.com/v1/projects/<ref>/analytics/endpoints/metrics` | `Authorization: Bearer <access token>`. The token can be scoped to one project with **Logs: Read only** ("The metrics endpoint uses the Logs permission"). OAuth scope `analytics:read`. Tokens expire after 7 days by default, so set a longer expiry. |

The docs warn that a Secret API key "bypasses Row Level Security and gives full access to your project's data. Anyone who reads your collector configuration can use it." That makes the Management API route, with its read-only token, the safer one for an outside hub.

**Scrape rate:** "Both endpoints emit the full set of metrics on each request, so configure your collector to scrape once per minute." The Management API route "accepts up to 10 requests per minute for each user and project", and all scrape jobs using that user's tokens on the same project share that limit (`metrics_access.mdx`).

**What it exposes:** about 200 series covering CPU and memory, disk I/O and WAL, connection pools (Postgres and Supavisor), and query performance (launch post). Example alert rules use names such as `pg_up`, `pg_database_size_mb` and `physical_replication_lag_physical_replication_lag_seconds` (`supabase/supabase-grafana`, `docs/example-alerts.md`). All of it is about the database. It has no Auth users, no request or error counts and no Edge Function data.

**Hubs:** Grafana Cloud's managed Prometheus can scrape it directly and "Works on Free and Pro tiers" of Grafana Cloud. The dashboard also has a one-click Grafana Cloud integration (launch post; `metrics/grafana-cloud.mdx`).

## 2. Logs

**Log drains are paid only.** "Log Drains are available as a project Add-On for all Pro, Team and Enterprise users." Each drain costs "$0.0822 per hour ($60 per month)", plus $0.20 per million events and egress, and drains aren't covered by the Spend Cap ([manage-your-usage/log-drains](https://supabase.com/docs/guides/platform/manage-your-usage/log-drains)). The pricing table reads `Log Drain | Not included` for Free.

**Retention on Free:** "Log retention (API & Database) | 1 day" and "Auth Audit Logs | 24 hours" (pricing table, and the table in `guides/observability/logs.mdx`). Free includes 1 GB of log ingest and 100 GB of log query. Going over brings a notice and a grace period, not a bill (pricing table; [manage-your-usage/logs-ingest](https://supabase.com/docs/guides/platform/manage-your-usage/logs-ingest)).

**Pulling logs through the Management API** is the free-plan alternative to drains:

- Endpoint: `GET` or `POST https://api.supabase.com/v1/projects/<ref>/analytics/endpoints/logs`, with an `sql` (ClickHouse dialect) or `lql` parameter, plus `iso_timestamp_start` and `iso_timestamp_end`. OAuth scope `analytics:read`.
- Time window: "The timestamp range must be no more than 24 hours and is rounded to the nearest minute." Without timestamps, "only the last 1 minute of logs will be queried" (OpenAPI description).
- Results: the docs say to "Use an explicit `limit` and narrow time range". The query surface "rejects `select *` and `count(*)`". "Without `sql`, this endpoint queries API Gateway events only" (`guides/observability/advanced-log-filtering.mdx`).
- The old `…/analytics/endpoints/logs.all` "has been removed and always responds with `410 Gone`" (OpenAPI).
- No document restricts this endpoint by plan, and the dashboard's Logs Explorer, which queries the same data, works on Free. Rate limit: 120 requests per minute per user, per project, per endpoint (`_partials/api_rate_limits.mdx`).

Every event is a row in one `logs` table, chosen by its `source` column (`guides/observability/log-field-reference.mdx`):

| `source`                                                                               | Covers                                                            | Watchline use                                                 |
| -------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------- |
| `edge_logs`                                                                            | HTTP requests through the API gateway, including REST and GraphQL | load, status codes, 4xx and 5xx                               |
| `postgrest_logs`                                                                       | PostgREST server logs                                             | Data API errors                                               |
| `postgres_logs`                                                                        | "Database activity, statements, and errors"                       | database errors                                               |
| `auth_logs` / `auth_audit_logs`                                                        | Auth server (login, JWT, OAuth, email) / audit events             | sign-in failures, sign-ups                                    |
| `function_edge_logs`                                                                   | "HTTP request and response for an Edge Function invocation"       | `sync-media`, `daily-digest`, `delete-account` … status codes |
| `function_logs`                                                                        | "`console` output from inside an Edge Function"                   | thrown or logged errors                                       |
| `storage_logs`, `realtime_logs`, `supavisor_logs`, `pgbouncer_logs`, `pg_upgrade_logs` | the other services                                                | —                                                             |

**What this means for the hub:** Free keeps logs for 1 day and one query spans at most 24 hours. A hub has to poll, for example every few minutes for error counts and hourly for summaries, or the data is gone. Polling sends Supabase-side logs only. Error reporting from inside the Edge Functions would still have to be pushed by the functions themselves, an open point on the map.

## 3. Usage figures through an API

From the Management API spec, these are retrievable per project:

| Figure                          | Endpoint                                                                                                                                                              | Notes                                                                                                                      |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Requests per service over time  | `GET /v1/projects/{ref}/analytics/endpoints/usage.api-counts?interval=` (`15min` to `7day`)                                                                           | returns `total_rest_requests`, `total_auth_requests`, `total_storage_requests` and `total_realtime_requests` per timestamp |
| Total request count             | `GET …/analytics/endpoints/usage.api-requests-count`                                                                                                                  | one `count`                                                                                                                |
| Edge Function stats             | `GET …/analytics/endpoints/functions.combined-stats?interval=&function_id=`                                                                                           | per function. Function ids come from `GET /v1/projects/{ref}/functions` (scope `edge_functions:read`)                      |
| Database size, connections, CPU | the metrics endpoint (section 1)                                                                                                                                      | `pg_database_size_mb` against the 500 MB Free limit                                                                        |
| Users                           | `POST /v1/projects/{ref}/database/query/read-only` (Beta, scope `database:read`) with e.g. `select count(*) from auth.users`, or the same SQL from inside the project | total users, not MAU                                                                                                       |
| Project status                  | `GET /v1/projects/{ref}` → `status`                                                                                                                                   | `ACTIVE_HEALTHY`, `INACTIVE` (paused), `PAUSING`, `RESTORING`, …                                                           |
| Per-service health              | `GET /v1/projects/{ref}/health?services=auth,db,rest,storage,realtime,pooler`                                                                                         | `ACTIVE_HEALTHY`, `COMING_UP` or `UNHEALTHY` per service                                                                   |
| Security and performance lints  | `GET /v1/projects/{ref}/advisors/security` and `…/performance` (experimental)                                                                                         | the same findings as the weekly emails                                                                                     |
| Plan                            | `GET /v1/organizations/{slug}` → `plan`, and `…/entitlements`                                                                                                         | `log.retention_days` and other limits                                                                                      |

**Not retrievable:** the Management API has no endpoint for organisation usage against quota, so there's none for egress (5 GB), cached egress, MAU (50,000), Edge Function invocations against the 500,000 quota, Storage size (1 GB) or Realtime totals (searched the full OpenAPI path list: no `usage` path under `organizations`, and no billing paths except project add-ons). Those figures show only on the dashboard's usage page. A hub can only approximate some of them: invocations by counting `function_edge_logs` rows, MAU by counting distinct `auth.users.last_sign_in_at` in the month. Limit figures are from the pricing page: 500 MB database, 5 GB egress, 5 GB cached egress, 50,000 MAU, 1 GB storage, 500,000 Edge Function invocations, 200 Realtime peak connections, 2 million Realtime messages, and 2 active free projects. Quotas apply organisation-wide: "The quota is applied to your entire organization, independent of how many projects you launch within that organization" ([billing-on-supabase](https://supabase.com/docs/guides/platform/billing-on-supabase)). Production and staging therefore draw on the same quota if they sit in one organisation.

## 4. What a paused project still exposes

- **Pausing rule:** "Supabase pauses Free Plan projects that show low activity over a 7-day period." Activity means "user database activity", and "Typically a few user requests to the database each day over the previous week is enough." Visiting the project in the dashboard also counts (`guides/platform/free-project-pausing.mdx`; KB [free-project-pausing](https://supabase.com/kb/faqs/platform/free-project-pausing), updated 2026-10-27).
- **Data kept:** "A paused project keeps all of its data and settings". It can be restored "for up to 1 year after it was paused" with **Resume project** (same pages). Paused projects don't count towards the 2-project limit and aren't charged (`billing-faq.mdx`).
- **What stays visible from outside:** the Management API still describes the project, and its `status` reads `INACTIVE` (OpenAPI enum). That is the signal a hub can poll. None of the docs say what the metrics, logs or usage endpoints return for a paused project. The project's own URL (direct metrics, Data API, Edge Functions) is served by the shut-down instance, so expect it to fail. Logs older than 1 day are gone anyway. _This is an inference, not a documented fact: verify on staging the next time it pauses._

## 5. What Supabase alerts on by itself, and to whom

| Alert                   | Trigger                                                                                                                                                      | Recipient                                                                                                                               | Source                                                                                                              |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Quota exceeded          | Free plan over any quota                                                                                                                                     | the organisation's **billing email address** ("you will get a notification to your billing email address and put under a grace period") | `_partials/billing/exceeding_usage_quotas.mdx`                                                                      |
| Fair Use restriction    | still over quota after the grace period: API requests return **402**, data is not deleted, and the restriction lifts at the next billing cycle or on upgrade | "You will receive a notification before Fair Use Policy restrictions are applied", except for suspected abuse                           | `billing-faq.mdx`; KB [exceed-egress-quota](https://supabase.com/kb/faqs/platform/exceed-egress-quota) (2026-11-30) |
| Pause warning           | about one week before an inactivity pause                                                                                                                    | **project owner**                                                                                                                       | `free-project-pausing.mdx` (a PR to change this to one day, #47991, was closed unmerged on 2026-09-24)              |
| Paused                  | once paused                                                                                                                                                  | **project owner**                                                                                                                       | same                                                                                                                |
| Weekly security summary | Security Advisor findings (e.g. tables without RLS, exposed columns)                                                                                         | "Organization owners receive weekly security emails"                                                                                    | blog, [Supabase Security Retro: 2025](https://supabase.com/blog/supabase-security-2025-retro) (2026-01-07)          |
| RLS disabled            | a table created with RLS off                                                                                                                                 | "project owners"                                                                                                                        | same                                                                                                                |
| Leaked secret           | a Secret API key or access token found leaked (e.g. on GitHub) is revoked                                                                                    | Platform Webhook `v1.project.secrets.leaked` / `v1.organization.secrets.leaked`                                                         | `guides/platform/webhooks/events.mdx`                                                                               |

**No docs mention** an email for errors, a spike in 5xx responses, a full disk or high CPU, or for approaching a quota before it is exceeded. Supabase sends no "80 % used" warning. Its alerts fire after the fact.

**Platform Webhooks:** these are organisation- or project-scoped HTTP callbacks for `v1.project.paused` (with `reason: "inactivity"`), `v1.project.status.changed`, `v1.project.restored`, secrets leaks and plan changes. They would give a hub push notice of a pause. But "Platform Webhooks is available to organizations on an early access allowlist. The API rejects a request from an organization outside the allowlist with `403`" (`guides/platform/webhooks.mdx`). Until the organisation is admitted, polling `GET /v1/projects/{ref}` is the free substitute.

## Open points for the map

- Run one `curl` per project against the metrics endpoint to resolve the docs-versus-pricing conflict.
- Check whether production and staging share one organisation. That decides whether quotas are pooled, and who the "billing email", "owner" and "project owner" are.
- Observe what the metrics and logs endpoints return the next time staging pauses.

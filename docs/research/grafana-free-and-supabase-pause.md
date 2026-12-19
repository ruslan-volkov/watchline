# Grafana Cloud Free after the trial, and what Supabase returns while paused

Read on 2026-12-19 from Grafana's and Supabase's docs, pricing pages and status page, and from `supabase/supabase-grafana`. Nothing was run against the Grafana stack or the Supabase projects. Builds on the research in "What can the free Supabase plan give an outside tool, and what does it already alert on?" and the trial scrape recorded in "Can Grafana Cloud Free scrape Supabase metrics with a read-only token?".

Q1 and Q2 use primary sources only. Q3 has no primary source, so it lists community reports, labelled as such.

## Q1. Is the Metrics Endpoint scrape on Free, and what happens when the trial ends?

**Metrics Endpoint on Free: not stated by Grafana; stated by Supabase.**

- Grafana's Metrics Endpoint reference doesn't name a plan, a limit on the number of scrape jobs, or a limit on series per scrape. It says you can set up "multiple configurations, known as 'scrape jobs'", that the default interval of 1 minute "should serve most use cases", and that a shorter one raises DPM, which "may have billing implications". [Grafana: Metrics Endpoint integration](https://grafana.com/docs/grafana-cloud/monitor-infrastructure/integrations/integration-reference/integration-metrics-endpoint/)
- Grafana's pricing and Free-tier pages don't mention integrations or scrape jobs per tier. [Grafana pricing](https://grafana.com/pricing/), [Grafana Cloud Free](https://grafana.com/products/cloud/free-tier/)
- Supabase's own docs say the Grafana Cloud route "works on Free + Pro tiers" and that you need "A Grafana Cloud account with Prometheus metrics enabled (Free or Pro tier)". That is Supabase speaking for Grafana, so it is good evidence but not Grafana's word. [Supabase: Metrics API](https://supabase.com/docs/guides/telemetry/metrics), [Supabase: Metrics API with Grafana Cloud](https://supabase.com/docs/guides/telemetry/metrics/grafana-cloud)
- No per-tier limit on job count or scrape interval is documented anywhere found. The interval floor of 30 seconds was seen in the form during the trial (recorded in "Can Grafana Cloud Free scrape Supabase metrics with a read-only token?"); whether Free changes it isn't documented.

**Trial end: documented only as "transition to the free forever plan, with usage restrictions".**

- "Account creation starts a 14 day trial period that allows you to send unlimited data and create unlimited users … When the trial ends, you can transition to the free forever plan, with usage restrictions." Nothing on which features turn off, or on what happens to data already stored. [Grafana: Create a Grafana Cloud account](https://grafana.com/docs/grafana-cloud/get-started/create-account/)
- The Free plan's restrictions that are documented:
  - Metrics: 10k active series a month, **14 days retention**. Logs, traces and profiles: 50 GB a month each, 14 days. 3 active Grafana users. [Grafana pricing](https://grafana.com/pricing/)
  - One stack per Free account; Free accounts can't create or delete individual services in a stack. [Grafana: Plans and stack tiers](https://grafana.com/docs/grafana-cloud/platform/pricing-and-usage/stack-plans/)
  - Dashboards and folders: "Free tier stacks are hard-limited at the default"; logs can be queried 14 days back. [Grafana: Usage limits](https://grafana.com/docs/grafana-cloud/platform/pricing-and-usage/usage-limits/)
- Not documented: whether samples older than 14 days written during the trial are deleted at the switch, or just age out. Either way, with 14-day retention, nothing from before about 14 days ago stays queryable on Free.

**Alerting restriction that already applies (trial and Free alike).** Accounts opened on or after 2026-04-20 on Free or Trial "can only send email alerts and reports to users within their Grafana instance. Other email recipients will be rejected", and Cloud Alertmanager isn't available, so alerting has to use the native Grafana Alertmanager. "All other integrations for alerting remain functional" (webhooks and so on). This stack was created in December 2026, so it is covered. The ADR 0033 alert on missing scrape data can email the owner only if the owner is a user of the stack's Grafana instance. [Grafana status: Restrictions on Alerts & Reports for Grafana Cloud Free/Trial Users](https://status.grafana.com/incidents/xg2h8ht1d44n) (resolved 2026-04-24)

## Q2. Do two projects at one scrape a minute fit Free?

**Free's metric limit.** 10k active series a month, 14 days retention. [Grafana pricing](https://grafana.com/pricing/) Usage is rated on _billable series_: "the higher of your 95th percentile active series and your total DPM divided by the included DPM". An active series is one that "has received new data points within the previous 20 minutes". Pro includes 1 DPM a series. [Grafana: Metrics pricing](https://grafana.com/docs/grafana-cloud/cost-management-and-billing/understand-your-invoice/metrics-invoice/) Free's included DPM isn't stated; one scrape a minute is 1 DPM a series, so billable series equal active series either way.

**What happens over the limit: not documented** in any Grafana doc found. The pricing and Free pages say nothing; the usage-limits page describes only dashboards, folders and traces. The stack's own limits can be read from the `grafanacloud-usage` data source (`grafanacloud_instance_metrics_limits`). [Grafana: Usage limits](https://grafana.com/docs/grafana-cloud/platform/pricing-and-usage/usage-limits/)

**Series per Supabase project.**

- Supabase's docs: the endpoint "surfaces ~200 Postgres performance and health series". [Supabase: Metrics API](https://supabase.com/docs/guides/telemetry/metrics)
- `supabase/supabase-grafana`'s example output, [`metrics.md`](https://github.com/supabase/supabase-grafana/blob/main/metrics.md) (last changed 2025-06-04), has **384 series** over 315 metric names, counted on 2026-12-19. Most are `node_*` (160 names; per-CPU, per-disk and per-network-device), then `go_*`, `pg_*`, `pgbouncer_*`, `process_*`. Its shorter [`docs/metrics.md`](https://github.com/supabase/supabase-grafana/blob/main/docs/metrics.md) has 179 distinct series. The README says "~200 metrics at a granularity of 1 minute". [supabase-grafana](https://github.com/supabase/supabase-grafana)
- No measured per-project count from a real Grafana Cloud stack was found.

**Estimate.** About 200 to 400 series a project, plus a handful Grafana adds per job (`up`, `scrape_*`). Two projects: about 400 to 800, roughly 4 to 8% of 10k, at 1 DPM. Even if the real payload were several times the example (more CPUs, more disks, more databases), it would still fit. **Fits Free with high confidence; the exact count is medium confidence** until it's read from the stack.

**Where to see the real number.** In the stack: **Cost Management and Billing → Usage**, then under **Product Breakdown** choose **Metrics**: active series and DPM. Or in **Explore** with the `grafanacloud-usage` data source: `grafanacloud_instance_active_series`, `grafanacloud_instance_samples_per_second` (× 60 for DPM), `grafanacloud_org_metrics_included_dpm_per_series`, and `grafanacloud_instance_metrics_limits`. In the stack's Prometheus, `count({job="supabase_staging"})` counts one job's series. [Grafana: Metrics pricing](https://grafana.com/docs/grafana-cloud/cost-management-and-billing/understand-your-invoice/metrics-invoice/), [Grafana: Usage limits](https://grafana.com/docs/grafana-cloud/platform/pricing-and-usage/usage-limits/)

## Q3. What do the metrics and logs endpoints return while a free project is paused?

**No evidence found** for either the metrics endpoint (`/customer/v1/privileged/metrics` or the Management API metrics route) or the Management API logs endpoints. Supabase's API reference lists the codes 200, 400, 401, 403, 404, 429 and 500 for the metrics scrape with no descriptions and no mention of paused projects. [Supabase: Scrape project metrics](https://supabase.com/docs/reference/api/v1-scrape-project-metrics) Searched: `supabase/supabase` issues and discussions, `supabase/supabase-grafana` issues, Answer Overflow (Supabase Discord archive), and the web.

Nearby community reports, **none about these endpoints**, so they can't be carried over:

- Community PR: Management API project health on a paused project answered **400 "No active services available"**, and the disk endpoint **404**; the API-counts endpoint still answered. [shahbaz242630/agentzaaheen#76](https://github.com/shahbaz242630/agentzaaheen/pull/76)
- Community blog: the Data API of a paused project answers **HTTP 540 "Project paused"**. [Tell Me When Down](https://tellmewhendown.com/blog/why-supabase-pauses-your-project)
- Discord archive: a project stuck in "Pausing" returned 544, 400 and 502 errors. [Answer Overflow thread](https://www.answeroverflow.com/m/1397984345758765229)

The only documented paused signal is still `GET /v1/projects/{ref}` reading `INACTIVE`.

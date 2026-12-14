# PostHog is the hub, and Grafana watches the database

Production and staging are watched from two free tools, each with its own job and nothing copied between them. PostHog holds users and the Error Reports from the mobile app, the web app and the Edge Functions. Grafana Cloud holds the database: CPU, memory, disk, connections, database size and whether it is up. No free tool covers both. PostHog can't read Supabase's metrics endpoint, and Grafana is weak on mobile and has no product analytics. Supabase's own emails stay the only alert when a quota is exceeded or a project pauses, because quota usage has no API.

Grafana reads each Supabase project through the Management API's metrics route, using an access token limited to that project with "Logs: Read only". It doesn't use Grafana's one-click Supabase integration, which needs a Secret API key. That key bypasses Row Level Security and would put full access to every account's data in a third-party tool's settings. The cost is an access token that expires, so Grafana alerts when a scrape stops returning data. Grafana runs one stack in the EU region, with production and staging as two scrape jobs. PostHog's free plan has one project, so staging shares it, kept apart by `app_env`.

A daily database job sends PostHog storage size, database size and account counts. Without it, nothing warns before the avatar storage limit is reached, and nothing counts people who send no events.

## Considered Options

- **PostHog alone**: one place to look, but no CPU, memory or connections, and only 5 alerts, checked hourly at best.
- **Adding Sentry for errors**: the best crash tooling, but its free plan has one user, 5,000 errors and 30 days of history, and it is a third place to look for something PostHog already does.
- **Grafana's one-click Supabase integration**: the quickest setup, but it needs the Secret API key. It stays the fallback only if Grafana's free plan doesn't allow the token route.

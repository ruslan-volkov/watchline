# Error reports are diagnostics, not analytics

Error reports from the mobile app, the web app and the Edge Functions follow ADR 0021's rule (behaviour, never the person or what they wrote) but not its consent. Turning off « Partager les statistiques d'usage » stops analytics only: Error Reports are still sent, without the user id, and the switch's description says so. Analytics is optional, but knowing the app is broken isn't, and the people who opt out are as likely to hit a crash as anyone. And an Edge Function can't read a switch stored on the device, so an Edge Function can attach the user id only when the client's request says it may. A missing or unknown answer leaves the report anonymous, and so does every report from the web app, which has no switch yet.

A report carries an allowlist, never the tool's defaults: the error type, the message with email-shaped strings and quoted values masked, the stack, the release, `app_env`, the route as a template, and ids, counts and lengths. A Guest's report adds `is_guest`. Nothing else goes: no request or response body, header, query string, console output or IP. Headers would put a working JWT in a third-party tool, and bodies and query strings carry what people typed. Development builds send nothing.

`app_env` is `development`, `staging` or `production`, shared with analytics. The mobile app reads it from its build variant, the web app from its Vercel project, and the Edge Functions from a secret set in each Supabase project, so staging builds no longer report as production.

## Considered Options

- **One switch for analytics and error reports**: one promise, nothing to explain, but crashes from opted-out people go unseen, and the Edge Functions would need the device's consent copied to the database to keep the promise.
- **Error reports always identified**: the most useful for debugging, but a person who asked not to be counted would still be named.

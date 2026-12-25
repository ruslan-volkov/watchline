# Error reports are diagnostics, not analytics

Error reports from the mobile app, the web app and the Edge Functions follow ADR 0021's rule (behaviour, never the person or what they wrote) but not its consent. Turning off « Partager les statistiques d'usage » stops analytics only: Error Reports are still sent, without the user id, and the switch's description says so. Analytics is optional, but knowing the app is broken isn't, and the people who opt out are as likely to hit a crash as anyone. And an Edge Function can't read a switch stored on the device, so an Edge Function can attach the user id only when the client's request says it may. A missing or unknown answer leaves the report anonymous. The web app follows the same rule with its own switch, the analytics checkbox in the account menu (amended, #244), and its description must say the same thing once the web sends Error Reports.

A report carries an allowlist, never the tool's defaults: the error type, the message with email-shaped strings and quoted values masked, the stack, the release, `app_env`, the route as a template, and ids, counts and lengths. A Guest's report adds `is_guest`. Nothing else goes: no request or response body, header, query string, console output or IP. Headers would put a working JWT in a third-party tool, and bodies and query strings carry what people typed. Development builds send nothing.

`app_env` is `development`, `staging` or `production`, shared with analytics. The mobile app reads it from its build variant, the web app from the GitHub environment Deploy web builds it in (`VITE_APP_ENV`, previews counting as `staging`), and the Edge Functions from a secret set in each Supabase project, so staging builds no longer report as production.

**Amended (#325): native crashes are the exception.** On mobile, a crash in native code (iOS or Android, not JavaScript) is also an Error Report, captured by PostHog's native SDK, and it doesn't follow the two rules above:

- **It is dropped, not sent anonymously, for people who turned off usage statistics.** The native SDK obeys the opt-out, and Watchline doesn't override it. This shares less than the rule, not more. The switch's description mustn't promise that every report is still sent.
- **It keeps the native SDK's device context:** model, OS, locale, timezone and carrier. None of it names a person, and none of it is what someone wrote.
- **No report carries an IP**, native or not: the PostHog project discards client IPs for every event, so nothing depends on each sender leaving it out.

The native SDK is one per device, so only the analytics client sets it up, and it opts out when that client does (#361). The JavaScript Error Report client, which never opts out, is kept off the native SDK: setting it up would opt the device back in to native crashes, and a fatal JavaScript error handed to it would leave with the native SDK's device context. `posthog-react-native` has no option for that, so `apps/mobile/src/lib/errorReportsClient.ts` answers the one private check that decides it, and a test with the native plugin mocked fails if an SDK upgrade moves it. Replacing it once the SDK offers a public option is tracked in #387. Fatal JavaScript errors then leave from the Error Report client's own disk queue, through the allowlist. The SDK still marks them for the native SDK, which drops React Native's own native copy of the same crash.

Native hooks that apply the allowlist and keep native crashes always sent were rejected: they would mean writing Swift and Kotlin on the privacy path only to report crashes from people who asked not to be counted. Leaving native crashes to App Store Connect and the Play Console was rejected too: that would put them outside the hub, with no alerts. The store consoles remain the place to look for what PostHog doesn't capture, such as hangs (ANRs) and out-of-memory kills.

**Amended (#412): usage statistics are now off until someone accepts them (ADR 0021), and Error Reports still don't wait for that.** They rest on legitimate interest, not consent, and the privacy policy says so. Two consequences: most Error Reports are now anonymous, and native crashes reach PostHog only from people who accepted. The store consoles show some of the others.

## Considered Options

- **One switch for analytics and error reports**: one promise, nothing to explain, but crashes from opted-out people go unseen, and the Edge Functions would need the device's consent copied to the database to keep the promise.
- **Error reports always identified**: the most useful for debugging, but a person who asked not to be counted would still be named.

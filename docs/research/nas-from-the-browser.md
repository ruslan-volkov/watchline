# Can a browser reach Radarr and Sonarr on a home server?

Research for [#454](https://github.com/ruslan-volkov/watchline/issues/454), 25 December 2026. It does not decide whether the NAS is in scope for the web app.

Versions checked: Radarr 7.1.2.11103 and Sonarr 4.0.20.3014, the latest stable releases. Claims marked **tested** come from running their LinuxServer.io container images with login set to Forms and Required, and calling them with `curl`. Claims marked **inference** are my reasoning, not a source's statement.

## Answer

Yes, if each service has an HTTPS address with a certificate the browser trusts.

- **Radarr and Sonarr need no CORS setup.** Both let any website call their API, and their own login setting does not get in the way.
- **The work is getting HTTPS.** Tailscale Serve is the shortest route. A reverse proxy or a Cloudflare Tunnel also works, as long as no second login sits in front of the API.
- **Chrome and Firefox ask the User for permission** when the address leads to a home or Tailscale network. An address that leads to a public IP gets no prompt.
- **Our Content-Security-Policy blocks every NAS address today.** It would need `connect-src https:`. That costs little, because the current policy already leaves ways to send a stolen key out.

## Radarr and Sonarr

### What they send

- The API's CORS policy is any origin, any method, any header: [Radarr `Startup.cs`](https://github.com/Radarr/Radarr/blob/v7.1.2.11103/src/NzbDrone.Host/Startup.cs#L68-L81), [Sonarr `Startup.cs`](https://github.com/Sonarr/Sonarr/blob/v4.0.20.3014/src/NzbDrone.Host/Startup.cs#L67-L80). Every v3 API controller uses it ([`VersionedApiControllerAttribute.cs`](https://github.com/Radarr/Radarr/blob/v7.1.2.11103/src/Radarr.Http/VersionedApiControllerAttribute.cs)).
- **The origins are not configurable.** The policy is hard-coded and reads no setting. Only a proxy in front could narrow it.
- `X-Api-Key` is a custom header, so the browser sends a preflight `OPTIONS` request first ([MDN](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS)).

**Tested**, identical on both services:

| Request | Status | CORS headers |
|---|---|---|
| `OPTIONS`, asking for `GET` with `x-api-key` | 204 | `Allow-Origin: *`, `Allow-Methods: GET`, `Allow-Headers: x-api-key` |
| `OPTIONS`, asking for `POST` with `content-type,x-api-key` | 204 | `Allow-Origin: *`, `Allow-Methods: POST`, `Allow-Headers: content-type,x-api-key` |
| `GET` with the right key | 200 | `Allow-Origin: *` |
| `GET` with no key | 401 | `Allow-Origin: *` |

The 401 carries the CORS header too, so the web app can tell a wrong key from an unreachable server.

### Their login setting

- CORS runs before authentication ([Radarr `Startup.cs`, `UseCors` then `UseAuthentication`](https://github.com/Radarr/Radarr/blob/v7.1.2.11103/src/NzbDrone.Host/Startup.cs#L270-L272)), so the preflight never needs a login.
- The API accepts the key alone, under a separate "API" scheme ([same file, the fallback policy](https://github.com/Radarr/Radarr/blob/v7.1.2.11103/src/NzbDrone.Host/Startup.cs#L186-L188)). The login method (Forms, External and so on) governs the web pages.

### Allowed Hosts can break it

- Both have an **Allowed Hosts** setting, which is checked before CORS ([Radarr](https://github.com/Radarr/Radarr/blob/v7.1.2.11103/src/NzbDrone.Host/ConfigureHostFilteringOptions.cs), [Sonarr](https://github.com/Sonarr/Sonarr/blob/v4.0.20.3014/src/NzbDrone.Host/ConfigureHostFilteringOptions.cs)). Radarr has it from 6.4.3; I did not trace which Sonarr 4 release added it.
- Empty, the default, accepts any host.
- **Tested:** once set, a request for a host not on the list gets a 400 with no CORS headers. The browser then reports only a failed request. The User must add the new HTTPS hostname to the list.
- Both services show a [health warning](https://github.com/Radarr/Radarr/blob/v7.1.2.11103/src/NzbDrone.Core/HealthCheck/Checks/AllowedHostsCheck.cs) when it is empty and login is not required for every address, so some Users will have filled it in.

## Getting HTTPS

| Route | What it needs | Reachable from | CORS |
|---|---|---|---|
| **Tailscale Serve** | Tailscale on the server and on every device; MagicDNS and HTTPS certificates turned on | The User's Tailscale network | No CORS handling documented; expected to pass through |
| **Tailscale Funnel** | The same on the server, plus a policy attribute; nothing on the browsing device | The internet | As Serve |
| **Reverse proxy** (nginx, Caddy) | A domain, a certificate, and either open ports or the DNS challenge | The internet or the home network | Works unless the proxy adds a login or its own CORS headers |
| **Cloudflare Tunnel, no Access** | A domain on Cloudflare; `cloudflared` on the server | The internet | Expected to pass through |
| **Cloudflare Tunnel with Access** | As above, plus Access rules | People the rules allow | Broken by default |

### Tailscale

- [Serve](https://tailscale.com/kb/1312/serve) shares a local port over HTTPS inside the User's Tailscale network and prompts to turn on certificates if they are off. Names are limited to the network's `*.ts.net` domain.
- [`--https=<port>`](https://tailscale.com/kb/1242/tailscale-serve) picks the port, so one machine can serve Radarr on 443 and Sonarr on 8443.
- [Funnel](https://tailscale.com/kb/1223/funnel) makes the same thing public, on ports 443, 8443 and 10000 only.
- Machine names become public, because [certificates are logged publicly](https://tailscale.com/kb/1153/enabling-https).

### Reverse proxy

- A public certificate needs a domain. Caddy fetches one by itself when [the domain points at the server and ports 80 and 443 are reachable](https://caddyserver.com/docs/automatic-https). The DNS challenge avoids open ports but needs the DNS provider's credentials.
- **A login at the proxy breaks the preflight.** A preflight [never carries credentials](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS) and [must get a 2xx answer](https://fetch.spec.whatwg.org/#cors-preflight-fetch). **Tested** with nginx basic auth: 401, no CORS headers. The fix is to leave `/api` out of the login. The [Servarr wiki](https://wiki.servarr.com/radarr/installation/reverse-proxy) example already does this with `auth_basic off`.
- **A proxy that adds its own `Access-Control-Allow-Origin` breaks it too.** **Tested:** nginx's `add_header` leaves two such headers, and the [CORS check](https://fetch.spec.whatwg.org/#cors-check) then fails, since the combined value matches neither `*` nor the origin. Add none, or remove the service's header first.
- Under a sub-path such as `/radarr`, the service's URL Base must match, and the address typed into Watchline must include it.

### Cloudflare

- A [published application](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/get-started/create-remote-tunnel/) needs a domain on Cloudflare. Without an Access policy, anyone on the internet can open it.
- The free certificate covers [first-level subdomains only](https://developers.cloudflare.com/ssl/edge-certificates/universal-ssl/limitations/) on a normal setup: `radarr.example.com`, not `radarr.home.example.com`.
- With Access on, [the preflight gets a 403](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/cors/). Turning on "Bypass OPTIONS requests to origin" fixes only the preflight. The real request still needs an Access login.
- That login does not fit our client. It needs cookies sent across sites, and [browsers may block those](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/cors/). It also needs a response naming our origin with `Allow-Credentials`, while Radarr and Sonarr answer `*`. A [service token](https://developers.cloudflare.com/cloudflare-one/access-controls/service-credentials/service-tokens/) would mean storing a second secret and sending more headers.
- **Inference:** the workable setup is to exempt `/api` from Access and rely on the API key there.

## What browsers do with a private address

An HTTPS page calling plain HTTP is normally blocked as mixed content. Separately, browsers now gate calls from a public page to the local network ("Local Network Access").

| Browser | Today |
|---|---|
| **Chrome** | Permission prompt [since 142](https://developer.chrome.com/release-notes/142), for HTTPS addresses too. [MDN's data](https://github.com/mdn/browser-compat-data/blob/main/api/Permissions.json) lists Edge and Chrome on Android as the same |
| **Firefox** | Permission prompt [for all users, rolling out from 151](https://www.firefox.com/en-US/firefox/151.0/releasenotes/) (May 2026) |
| **Safari** | No prompt. The feature is [off by default and marked unstable](https://github.com/WebKit/WebKit/blob/d8e21fca1191590f19ad135448892b63e175a221/Source/WTF/Scripts/Preferences/UnifiedWebPreferences.yaml#L4146-L4154) in WebKit, but [being built](https://bugs.webkit.org/show_bug.cgi?id=319907) |

- **What counts is the IP address the name leads to,** not the name ([spec](https://wicg.github.io/local-network-access/)). A home domain that resolves to a public IP gets no prompt. The same domain resolving to `192.168.x.x` at home does.
- **Tailscale addresses count as local.** Tailscale uses [`100.64.0.0/10`](https://tailscale.com/kb/1015/100.x-addresses), which the spec, [Chrome](https://chromium.googlesource.com/chromium/src/+/d8b0da97b23cb952c7471ecfc4d82d66fe573693/services/network/public/cpp/ip_address_space_util.cc#219) and [Firefox](https://github.com/mozilla-firefox/firefox/blob/76881a5ec75f46263b00a2feb9d2d513c922b342/netwerk/dns/DNS.cpp#L320-L321) all treat as local. So Serve gets a prompt in both.
- **Our 8-second timeout may fire while the prompt is open** (**inference**). `arrRequest.ts` aborts a read after 8 seconds and reports `unreachable`. The web app would need to explain the prompt first, and can check the [`local-network` permission](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Local_network_access).

### Plain HTTP

ADR 0001 says a browser only reaches an HTTPS address. That is no longer strictly true, but it is still the right rule for us:

- Once the User allows it, Chrome lets an HTTPS page call plain HTTP on [a private IP address, a `.local` name, or a request marked `targetAddressSpace: "local"`](https://developer.chrome.com/blog/local-network-access).
- Firefox's current source has neither that request option ([`Request.webidl`](https://github.com/mozilla-firefox/firefox/blob/76881a5ec75f46263b00a2feb9d2d513c922b342/dom/webidl/Request.webidl)) nor a local-network exception in its [mixed content check](https://github.com/mozilla-firefox/firefox/blob/76881a5ec75f46263b00a2feb9d2d513c922b342/dom/security/nsMixedContentBlocker.cpp). Safari has the feature off.
- Our policy's `upgrade-insecure-requests` would rewrite the address to `https:` even in Chrome, judging by [its source](https://chromium.googlesource.com/chromium/src/+/d8b0da97b23cb952c7471ecfc4d82d66fe573693/third_party/blink/renderer/core/loader/mixed_content_checker.cc#1149).

## Content-Security-Policy

`apps/web/vercel.json` allows connections to `'self'`, `https://*.supabase.co`, `wss://*.supabase.co` and PostHog. Every NAS address is blocked.

| Option | Works for | Catch |
|---|---|---|
| **`connect-src https:`** | Any HTTPS address on any port | The page may connect to any HTTPS server |
| **A fixed list, e.g. `https://*.ts.net:*`** | Tailscale Users only | Anyone can get a `ts.net` name, so it stops a careless attacker only |
| **A policy per User** | Any address | A static site cannot do it: the header is sent before the app knows who the User is. It would need server code and a cookie |

- Use `https:`, not `https://*`. A host without a port [matches the default port only](https://www.w3.org/TR/CSP3/#match-url-to-source-expression).
- The page cannot loosen its own policy later. Extra policies [can only restrict further](https://www.w3.org/TR/CSP3/#multiple-policies).

### What it costs

The API key would sit in browser storage, where any script running on our page can read it. The key gives full control of the User's Radarr or Sonarr.

- `connect-src` does not stop a malicious script from running. `script-src 'self'` does, and it would not change.
- `connect-src` limits where a script that does run can send the key. `https:` removes that limit.
- **That limit is already weak** (**inference**). `https://*.supabase.co` covers every Supabase project, and [functions are served from that domain](https://supabase.com/docs/guides/functions/quickstart), so an attacker can make their own. A script can also send the page to another site with the key in the address, and [CSP 3](https://www.w3.org/TR/CSP3/) has no directive against that.
- So the added risk is small, and `script-src 'self'` is the protection to guard. Naming our own Supabase project instead of `*.supabase.co` helps only while `connect-src` stays narrow.
- Because the services accept any origin, a stolen key works from anywhere that can reach the server. Serve limits that to the User's own network. Funnel, a public proxy and an open tunnel do not.

## Setup steps for a User

Tailscale Serve, the shortest route:

1. Install Tailscale on the server and on each computer or phone that will use Watchline's web app.
2. In Tailscale's admin console, turn on MagicDNS and HTTPS certificates.
3. On the server, run `tailscale serve --bg --https=443 7878` for Radarr and `tailscale serve --bg --https=8443 8989` for Sonarr.
4. If Allowed Hosts is filled in, add the `*.ts.net` hostname in both services.
5. In Watchline, enter each address and API key. The addresses sync; the keys must be entered again in every browser.
6. In Chrome or Firefox, allow local network access when asked.

With a reverse proxy or Cloudflare Tunnel, steps 1 to 3 become: own a domain, point it at the server or tunnel, get a certificate, and keep any extra login off `/api`. Step 6 applies only if the address leads to a private IP.

## What can't be made to work

- **A plain `http://192.168.x.x:7878` address** in every browser. At best it could work in Chrome, after changing our policy.
- **A certificate the browser doesn't trust**, such as a self-signed one, unless the User installs its authority on every device.
- **A proxy login or Cloudflare Access in front of `/api`**, with the client we have.
- **Serve from a device without Tailscale**, such as a work computer. Funnel or a public address is needed.
- **Saying exactly why a connection failed.** The browser [hides the reason](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS), so a blocked preflight, a refused permission, a bad certificate and a server that is off all look the same.
- **Limiting the services to Watchline's origin** from their own settings.

## Not verified

- No end-to-end run from a real HTTPS page in a browser. CORS was checked with `curl`; browser behaviour comes from docs and source code.
- Tailscale Serve, Funnel and Cloudflare Tunnel were not run. Their docs mention no change to CORS headers or `OPTIONS` without Access, but none promises it.
- Whether a request waits while Chrome's or Firefox's prompt is open, and how long each remembers the answer.
- Whether Funnel shows a prompt on a device that is itself on the Tailscale network, where the name may lead to the private address.
- Chrome on iPhone, and Firefox on Android.
- Source links for Chrome, Firefox and WebKit are to their main branches on the day of writing, which can be ahead of the released browser.
- Releases older than the two tested.

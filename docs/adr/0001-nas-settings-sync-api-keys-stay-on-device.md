# NAS settings sync through Supabase; the API keys stay on each device

With a web app alongside the mobile app, setting up the **NAS** again on every device stops being acceptable, and the NAS will be reachable from the internet, so every client can talk to it. Each service's address, **Quality Profile** and default folder therefore sync through Supabase with the **User**. Each service's API key is still entered on each device and never leaves it: it grants full control of the user's Radarr or Sonarr, and syncing it would make Watchline hold the keys to every user's home server.

## Considered Options

- **Everything on each device** (the original choice): no credentials or NAS addresses on our side, but the web app would need its own setup.
- **Everything synced, API keys encrypted in Vault**: one setup for all devices, but a breach of Watchline becomes a breach of every user's NAS.

## Consequences

- A browser only reaches an HTTPS address (it blocks plain HTTP from an HTTPS page as mixed content), and Radarr and Sonarr must accept calls from the web app's origin.
- On the web, the API key lives in browser storage, which is weaker than the mobile keychain.

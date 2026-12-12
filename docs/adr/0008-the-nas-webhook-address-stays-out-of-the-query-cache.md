# The NAS webhook address stays out of the query cache

The **NAS** screen shows the address Radarr and Sonarr post to when a download finishes, and the token in it is that address's only credential. Every other piece of server data goes through TanStack Query, but its cache is persisted to AsyncStorage in clear (`apps/mobile/src/lib/queryPersist.ts`). So the webhook address is read from Supabase each time the screen opens and kept in the screen's state only, never in a query.

The same holds for the NAS settings and this device's API keys (ADR 0001): they are held in a React context, per User, never in a query (ADR 0023).

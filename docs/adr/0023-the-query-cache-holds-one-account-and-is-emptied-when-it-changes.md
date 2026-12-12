# The query cache holds one account, and is emptied when it changes

The mobile app persists its TanStack Query cache to AsyncStorage, so a cold start shows the last lists at once instead of spinners. That cache holds one account's data, in clear. So `AuthProvider` empties it, persisted copy included, whenever the session belongs to someone else than before. The one exception is someone with no session becoming a **Guest** (ADR 0007): the cache then holds only what anyone may read, and the Track that created the Guest is still settling in it.

Because the persisted copy is in clear, nothing secret goes into a query: the NAS webhook address (ADR 0008), and the NAS settings with this device's API keys (ADR 0001), are read through plain calls and held in a React context, per User, never in the cache.

The web keeps its cache in memory only, with no persister, so nothing about an account outlives the tab, and the auth context empties it on a change of User as well.

## Consequences

- A persisted cache outlives the build that wrote it, and an over-the-air update does not change the app version. So `CACHE_VERSION` in `apps/mobile/src/lib/queryPersist.ts` is bumped by hand whenever a cached query's key or data changes shape (`CODING_STANDARDS.md`).

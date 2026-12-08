# The Catalogue copy is stored in French and English

Watchline speaks French or English, in each User's Language, so a Media's title and overview have to exist in both. The shared copy of the Catalogue stores both, fetched together by `sync-media`, and each app and each Notification picks the one in the reader's Language. One Media row is still shared by everyone who tracks it.

## Considered Options

- **Keep the stored copy in French, and ask the Catalogue live in the User's Language on the Media details screen**: no schema change, but lists, the Timeline and every Notification are built from the stored copy, so an English User would still read « La Casa de Papel » everywhere but one screen.
- **A French-only Catalogue**: an English interface around French titles and overviews reads as broken.

## Consequences

- The `media` copy gains a column per Language for each translatable field, and `sync-media` asks TMDB for both. A Language added later means a migration and a re-sync, not a config change.
- When TMDB has no translation, the field falls back to the other Language, then to the original title.

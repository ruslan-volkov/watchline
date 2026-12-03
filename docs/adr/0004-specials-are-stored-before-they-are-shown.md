# Specials are stored before they are shown

The **Catalogue** copy stores a **Series**' **Specials** (Season 0) with everything else, but the detail screen lists only the numbered **Seasons** for now. Storing them means that showing and **Marking** them (« Épisodes spéciaux ») can come later without changing the sync. Showing them now would need a design for an optional Season that never counts toward **Progress**, which wasn't part of the status-transitions work (#56). Until then, Specials can't be Marked from the app, but a Mark on one, if there is one, is kept and never counts.

`numberedSeasons` in `apps/mobile/src/features/watch/mediaCopy.ts` is the filter the screen uses; drop it when the Specials UI lands.

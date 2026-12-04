# Tests de bout en bout (Maestro)

Parcours utilisateur joués sur le simulateur iOS, contre un Supabase **local** (Docker) —
jamais contre la prod. Sans jeton TMDB dans le build, la recherche répond depuis
`packages/client/src/catalogue/mock.ts`, donc les titres sont stables. L'Edge Function `sync-media`, servie sans
jeton TMDB, copie ces mêmes titres depuis `supabase/functions/sync-media/fixtures.ts` : ajouter
un titre marche sur une base locale vide.

## Prérequis (une fois)

- Xcode installé et sa licence acceptée : `sudo xcodebuild -license accept`
- Docker lancé
- Maestro : `brew install mobile-dev-inc/tap/maestro` (nécessite un JDK : `brew install openjdk`)
- Un simulateur iOS « iPhone 17 Pro » (autre appareil : `E2E_DEVICE="iPhone 17" npm run test:e2e`)

## Lancer

```bash
npm run test:e2e
npm run test:e2e -- .maestro/friends.yaml   # seulement ces flows
```
Le script (`apps/mobile/scripts/e2e-ios.sh`) démarre Supabase local, construit l'app en **Release**
(le bundle JS est embarqué : pas de Metro) avec `EXPO_PUBLIC_SUPABASE_*` pointant vers la
stack locale, l'installe sur le simulateur, puis lance les flows de ce dossier.

L'app est construite avec `APP_VARIANT=development` (id `com.rvolkov.watchline.dev`) pour ne
pas écraser une vraie installation de « Watchline ».

## Les flows

- `onboarding-add-title.yaml` : inscription, pseudo, ajout d'un titre, présence dans la watchlist.
- `friends.yaml` : demande d'ami, activité visible, puis « Activité masquée ». L'amie est un
  second utilisateur créé et piloté par l'API (`scripts/*.js`, qui reçoivent `API_URL` et
  `ANON_KEY` via `maestro test -e`) : pas besoin d'un second simulateur.
- `nas-download.yaml` : relie l'app à un Radarr et un Sonarr, puis télécharge un film et une
  série. Pour le film, un appui long ouvre le choix du profil de qualité, puis on annule et
  on télécharge avec le profil par défaut ; pour la série, l'appui long choisit un autre
  profil (`UHD-4K`). Radarr et Sonarr sont simulés par `apps/mobile/scripts/fake-arr.mjs`, que
  `apps/mobile/scripts/e2e-ios.sh` démarre (clé API `test-key`).
- `recommendations.yaml` : l'ami recommande une série (via l'Edge Function `recommend-media`,
  que `apps/mobile/scripts/e2e-ios.sh` sert le temps du test), ajout à la liste, envoi d'un titre en
  retour, puis relance.
- `rating-notes.yaml` : note d'un titre vu avec un commentaire, visible sur la fiche, puis
  l'ami (piloté par l'API) voit l'activité mais jamais le commentaire.
- `series-progress.yaml` : la fiche d'une série lit ses saisons et sa progression dans la
  copie du Catalogue ; cocher un épisode, puis en sauter un, déplace le prochain épisode.
- `now-watching.yaml` : une série suivie « En cours » apparaît dans la watchlist et dans « À
  rattraper » avec sa progression lue dans la copie du Catalogue ; on y coche le prochain épisode.
- `status-by-hand.yaml` : passer une série à « Vu » à la main coche tous ses épisodes et
  propose la note ; refusé tant que des épisodes ne sont pas diffusés ; « Annuler » après
  « Celui-ci + les précédents » remet la série « À voir ».
- `dropped.yaml` : une série « Abandonné » quitte la watchlist et « À rattraper », apparaît
  dans la bibliothèque sous « Abandonné », et cocher son épisode suivant la remet « En cours ».
- `deep-link.yaml` : un lien `watchlinedev://` ouvre son écran, app lancée puis au démarrage
  à froid (deux chemins distincts du scene delegate iOS).
- `subflows/` : étapes partagées (non lancées seules par `maestro test .maestro`).

> ⚠️ La stack locale `watchline-e2e` est partagée par tous les worktrees qui utilisent
> `supabase/config.toml`. Un `supabase db reset` lancé ailleurs pendant un test efface ses
> comptes et le fait échouer ; relancer suffit.

## Écrire un flow

- Cibler par texte visible ou `accessibilityLabel` d'abord ; `testID` seulement pour les
  champs de saisie, qui n'ont pas de texte propre (`sign-up-email`, `onboarding-username`…).
- Un compte neuf par exécution (e-mail horodaté) : les flows n'ont pas besoin de remise à zéro
  de la base.

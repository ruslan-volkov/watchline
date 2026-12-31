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
- Un runtime iOS dans Xcode : le script crée lui-même ses simulateurs « iPhone 17 Pro »

## Lancer

```bash
npm run test:e2e
npm run test:e2e -- .maestro/friends.yaml   # seulement ces flows
```
Le script (`apps/mobile/scripts/e2e-ios.sh`) prend une place (voir ci-dessous), construit l'app en
**Release** (le bundle JS est embarqué : pas de Metro) avec `EXPO_PUBLIC_SUPABASE_*` pointant vers
la stack de cette place, l'installe sur son simulateur, puis lance les flows de ce dossier.

L'app est construite avec `APP_VARIANT=development` (id `com.rvolkov.watchline.dev`) pour ne
pas écraser une vraie installation de « Ostensibly ».

> ⚠️ Le projet Xcode porte le nom affiché de l'app : `ios/OstensiblyDev.xcworkspace`. Un dossier
> `apps/mobile/ios` généré avant le changement de nom contient encore `WatchlineDev`, et le build
> échoue : supprimer ce dossier une fois, le script le régénère.

## Plusieurs worktrees à la fois

Deux runs peuvent tourner en même temps sur le même Mac, chacun dans sa **place** (ADR 0038).
`apps/mobile/scripts/with-e2e-slot.sh` prend la place, puis lance dedans la commande qu'on lui
donne. Une place a ses propres ressources, créées au premier usage puis réutilisées :

|                          | Place 1                | Place 2                |
| ------------------------ | ---------------------- | ---------------------- |
| Simulateur               | `Ostensibly e2e 1`     | `Ostensibly e2e 2`     |
| Stack Supabase           | `watchline-e2e-slot-1` | `watchline-e2e-slot-2` |
| API, base                | 25421, 25422           | 25521, 25522           |
| Faux Radarr, faux Sonarr | 25431, 25432           | 25531, 25532           |

- Un troisième run attend, et affiche les worktrees qui tiennent les deux places.
- Une place est rendue à la fin du run, même s'il échoue ou s'il est tué. Le run suivant arrête
  d'abord ce qu'un run tué net (`kill -9`) aurait laissé tourner.
- La base de la place est recréée quand les migrations, `config.toml`, `seed.sql`, `roles.sql`, les
  modèles d'e-mail ou la version de la CLI Supabase changent d'un run à l'autre.
- Un seul build et un seul démarrage du pilote Maestro à la fois.
- Si le pilote ne démarre pas, ou meurt en cours de suite
  ([maestro#3538](https://github.com/mobile-dev-inc/maestro/issues/3538)), le script relance les
  flows perdus avec lui, trois essais en tout. Un flow qui échoue pour une autre raison n'est
  jamais relancé.
- Sur ces simulateurs, iOS ne propose pas d'enregistrer les mots de passe (réglage
  `allowPasswordAutoFill`) : la fenêtre, parfois tardive, recouvrait l'app au milieu d'un flow.
- Le Mac ne se met pas en veille pendant un run (capot ouvert).
- Le simulateur du développeur et la stack `watchline-e2e` ne sont jamais touchés.

L'état des places, leurs journaux (`functions.log`, `fake-arr.log`) et leur copie de `supabase/`
sont dans `~/Library/Caches/watchline-e2e`. Entre deux runs, simulateurs et stacks restent
allumés ; pour libérer la mémoire :

```bash
xcrun simctl shutdown "Ostensibly e2e 1"
supabase stop --workdir ~/Library/Caches/watchline-e2e/slot-1/project
```

## En anglais

La suite tourne en anglais. Chaque `launchApp` lance l'app avec les arguments
`AppleLanguages: (en)` et `AppleLocale: en_US`, qui ne valent que pour l'app et ce lancement :
l'écran d'inscription parle anglais, et le compte créé démarre en anglais. Un nouveau
`launchApp` les répète. Les recherches tapent donc le titre anglais des fixtures (`Comet`,
`The Watchers`, `Office 14`). Seul `onboarding-add-title.yaml` passe en français, à la fin.

Si `expo-localization` ignorait ces arguments, le repli serait d'écrire le même réglage pour
l'app sur le simulateur (`xcrun simctl spawn booted defaults write com.rvolkov.watchline.dev
AppleLanguages -array en`), à refaire après chaque `clearState`, qui efface les préférences de
l'app.

## Les flows

- `onboarding-add-title.yaml` : inscription, pseudo, ajout d'un titre, présence dans la watchlist,
  puis passage en français sur le Profil : l'app change de **Language** tout de suite, et la
  garde au relancement malgré l'appareil en anglais.
- `sign-out-sign-in.yaml` : ajout d'un titre, déconnexion depuis le Profil, puis connexion avec le
  même compte : le titre est toujours dans la watchlist.
- `delete-account.yaml` : « Annuler » laisse le compte en place ; confirmer ramène à l'écran de
  connexion, qui refuse ensuite les mêmes identifiants. `scripts/check-sign-in.js` demande à l'API
  la raison du refus : l'écran affiche aussi une erreur quand elle est injoignable.
- `friends.yaml` : demande d'ami, activité visible, puis « Activité masquée ». L'amie est un
  second utilisateur créé et piloté par l'API (`scripts/*.js`, qui reçoivent `API_URL` et
  `ANON_KEY` via `maestro test -e`) : pas besoin d'un second simulateur.
- `friend-requests.yaml` : l'amie envoie une demande par l'API (`scripts/request-from-friend.js`),
  refusée, puis une autre, acceptée ; on la retire ensuite de la liste d'amis. Deux personnes
  n'ont jamais qu'une ligne `friendships` : renvoyer une demande échoue si le refus ou le retrait
  n'a pas effacé la précédente.
- `nas-download.yaml` : relie l'app à un Radarr et un Sonarr, puis télécharge un film et une
  série. Pour le film, un appui long ouvre le choix du profil de qualité, puis on annule et
  on télécharge avec le profil par défaut ; pour la série, l'appui long choisit un autre
  profil (`UHD-4K`). Radarr et Sonarr sont simulés par `apps/mobile/scripts/fake-arr.mjs`, que
  `apps/mobile/scripts/with-e2e-slot.sh` démarre (clé API `test-key`).
- `recommendations.yaml` : l'ami recommande une série (via l'Edge Function `recommend-media`,
  que `apps/mobile/scripts/with-e2e-slot.sh` sert le temps du test), ajout à la liste, envoi d'un titre en
  retour, puis relance.
- `rating-notes.yaml` : note d'un titre vu avec un commentaire, visible sur la fiche, puis
  l'ami (piloté par l'API) voit l'activité mais jamais le commentaire.
- `series-progress.yaml` : la fiche d'une série lit ses saisons et sa progression dans la
  copie du Catalogue ; cocher un épisode, puis en sauter un, déplace le prochain épisode.
  Cocher puis décocher la saison 1 entière met à jour la progression, à l'écran et en base
  (`scripts/check-list.js` : l'écran change avant la réponse du serveur).
- `now-watching.yaml` : une série suivie « En cours » apparaît dans la watchlist et dans « À
  rattraper » avec sa progression lue dans la copie du Catalogue ; on y coche le prochain épisode.
- `last-watched.yaml` : ajouter une série « En cours » demande le dernier épisode vu et coche
  jusqu'à lui ; sur la fiche, « Je suis à jour » coche tout et propose la note.
- `status-by-hand.yaml` : passer une série à « Vu » à la main coche tous ses épisodes et
  propose la note ; refusé tant que des épisodes ne sont pas diffusés ; « Annuler » après
  « Celui-ci + les précédents » remet la série « À voir ».
- `dropped.yaml` : une série « Abandonné » quitte la watchlist et « À rattraper », apparaît
  dans la bibliothèque sous « Abandonné », et cocher son épisode suivant la remet « En cours ».
- `pause-remove.yaml` : une série mise en pause quitte la watchlist, se retrouve dans la liste « En
  pause » et y est reprise ; retirée depuis la recherche, elle revient avec son **Status** et sa
  progression après « Annuler » dans le toast. Sans « Annuler », elle est effacée en base.
- `deep-link.yaml` : un lien `watchlinedev://` ouvre son écran, app lancée puis au démarrage
  à froid (deux chemins distincts du scene delegate iOS).
- `feedback.yaml` : depuis le Profil, « Send feedback » ouvre le formulaire ; Envoyer à vide
  dit ce qui manque, Annuler garde le brouillon, l'envoi ferme la feuille, affiche le merci et
  vide le brouillon.
- `subflows/` : étapes partagées (non lancées seules par `maestro test .maestro`).

## Écrire un flow

Un flow ne lit jamais le texte de l'app : il survit à un changement de formulation ou de
**Language**. Un sélecteur est l'une de ces trois choses, et rien d'autre :

1. **Un `testID`** en kebab-case, `<écran>-<élément>[-<qualificatif>]` : `search-input`,
   `media-back`, `tabs-profile`. Un composant partagé prend son propre nom comme écran
   (`toast-undo`, `status-sheet-watching`, `rating-save`).
   - Une ligne de liste est repérée par ses données, jamais par sa position : le type et l'id
     Catalogue de son **Media** (`search-result-movie-100002-…`, `library-poster-tv-200005`),
     l'**Episode** si la ligne en parle (`home-catch-up-tv-200005-s1e2`), l'id d'un ami
     (`friends-send-${output.friendId}`).
   - Un état visible est un code à la fin du `testID` : `nas-radarr-status-connected`,
     `media-status-completed-selected`, `search-result-movie-100002-plan-to-watch`,
     `media-progress-next-s1e2-1-8`, `media-download-downloaded`, et la **Language** que lit le
     Profil, `profile-language-label-fr`. Le code d'un **Status**
     est celui du schéma en kebab-case. Les codes sont écrits par
     `apps/mobile/src/lib/testIds.ts`. Attendre un état, c'est attendre son `testID`.
2. **Une donnée de fixture**, seulement à l'intérieur d'un élément trouvé par `testID` :
   une version de `fake-arr.mjs`, le message d'un ami, une note saisie par le flow
   (`id: media-notes` + `text: ${NOTE}`). Pas de titre de **Media** : il change avec la
   **Language**, et le code d'id dit déjà de quel Media il s'agit.
3. **Une regex bilingue** (`Not Now|Pas maintenant`), pour les dialogues système d'iOS
   seulement. Une alerte native de l'app (`Alert.alert`) est dessinée par iOS et ne peut pas
   porter de `testID` : elle suit la même règle, ses boutons sont cherchés en français et en
   anglais (`Annuler|Cancel`), et un titre d'alerte ne s'asserte pas, le bouton suffit.

Un `accessibilityLabel` est du texte : aucun flow ne s'en sert comme sélecteur. Un `testID`
manquant s'ajoute au composant, sans toucher son texte. Sous un élément accessible (une ligne
de recherche, une carte), iOS cache les enfants : on vise l'élément par son `testID` et on
tape à l'endroit de l'enfant avec `point` (`point: 97%,50%` pour le « + » d'une ligne
ou la coche d'une saison).

- Un compte neuf par exécution (e-mail horodaté) : les flows n'ont pas besoin de remise à zéro
  de la base.

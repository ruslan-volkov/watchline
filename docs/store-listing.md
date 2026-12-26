# Store listing texts

The texts for the App Store and Google Play pages, in French and English. A person copies them into the store consoles. Nothing in the repo sends them.

A change to a text needs a new count. A feature named here has a row for mobile in `docs/features.md`. The privacy answers are not here: they belong to the store declarations of #437, and these texts must not say more than those do.

## Name

The maintainer chose the longer form for the App Store, because App Store Connect says "Ostensibly" alone is taken. The name under the icon and in the app is "Ostensibly" in both cases.

| Form                   | English                            | French                              | App Store | Google Play          |
| ---------------------- | ---------------------------------- | ----------------------------------- | --------- | -------------------- |
| Alone                  | `Ostensibly` (10)                  | `Ostensibly` (10)                   | Taken     | To choose            |
| With descriptive words | `Ostensibly: Movies & Series` (27) | `Ostensibly : films et séries` (28) | Chosen    | To choose, suggested |

The number is the count of characters, out of 30 in both stores. The longer form is suggested on Google Play so that both stores show the same name.

## English

### App Store, English

Name: 27 of 30 characters.

```text
Ostensibly: Movies & Series
```

Subtitle: 30 of 30 characters.

```text
What you watch, simply tracked
```

Promotional text: 162 of 170 characters.

```text
Search for a movie or a series, choose a status and mark each episode you watch. Your friends can recommend titles to you, and you can add them to your watchlist.
```

Keywords: 97 characters, 97 bytes, limit 100.

```text
watchlist,episode,season,tracker,tv show,film,calendar,rating,progress,friends,recommendation,nas
```

Description: the text under "Description for both stores, English".

### Google Play, English

Title, in the suggested form: 27 of 30 characters.

```text
Ostensibly: Movies & Series
```

Short description: 73 of 80 characters.

```text
Track movies and series, mark episodes, recommend titles to your friends.
```

Full description: the text under "Description for both stores, English".

### Description for both stores, English

Description: 2,093 of 4,000 characters.

```text
Ostensibly keeps track of the movies and series you watch: where you are, what comes next and what you thought of it.

Your lists
Search for a movie or a series, or look through what’s trending this week. Add a title to your lists with a status: plan to watch, watching, completed or dropped. If you need a break from a series, pause it and come back to it later.

Episode by episode
Open a series to see its seasons, its episodes and your progress. Mark each episode you watch. If you’re already further along, mark an episode and all the earlier ones together.

What to watch, and when
Home gathers what you have to catch up on, and you can mark the next episode from there. The calendar view sets out release dates month by month. With notifications on, the daily digest tells you in the morning which movies and next episodes from your lists come out that day.

Your library
Your library holds the titles you’ve completed, and those you’ve dropped have their own shelf. Rate a title out of five stars, with a note if you like. Counters show how many movies, series and episodes you’ve watched, and your average rating.

With your friends
Find your friends by username and send them a friend request. Once they accept, you see each other’s activity, unless one of you has hidden it. Recommend a title to a friend with a short message, and nudge them later if you want. When a friend recommends something to you, add it to your watchlist or answer “Not for me”.

If you have a NAS
Connect your own Radarr (movies) and Sonarr (series), then start a download from a title’s page and choose its quality profile. You can also be notified when a download is complete. The rest of the app works without a NAS.

Made to suit you
Use the app in English or French, with a light or dark theme and a comfortable or compact display. Choose which notifications you receive.

You need an account to use Ostensibly. The app doesn’t play movies or episodes.

Movie and series details come from TMDB. This application uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.
```

## French

### App Store, French

Name: 28 of 30 characters.

```text
Ostensibly : films et séries
```

Subtitle: 30 of 30 characters.

```text
Ton suivi, épisode par épisode
```

Promotional text: 144 of 170 characters.

```text
Cherche un film ou une série, choisis un statut et marque chaque épisode que tu as vu. Tes amis te recommandent un titre ? Ajoute-le à ta liste.
```

Keywords: 93 characters, 94 bytes, limit 100.

```text
watchlist,saison,calendrier,note,ami,recommandation,progression,rattraper,regarder,cinéma,nas
```

Description: the text under "Description for both stores, French".

### Google Play, French

Title, in the suggested form: 28 of 30 characters.

```text
Ostensibly : films et séries
```

Short description: 80 of 80 characters.

```text
Suis tes films et séries, marque tes épisodes, recommande des titres à tes amis.
```

Full description: the text under "Description for both stores, French".

### Description for both stores, French

Description: 2,266 of 4,000 characters.

```text
Où en es-tu dans cette série ? Quel film voulais-tu voir ? Ostensibly garde le fil de tout ce que tu regardes, et de ce que tu en as pensé.

Ton suivi
Cherche un film ou une série, ou pioche dans les tendances de la semaine. Ajoute un titre à ton suivi avec son statut : à voir, en cours, vu ou abandonné. Besoin de souffler ? Mets une série en pause et reprends-la quand tu veux.

Épisode par épisode
La fiche d’une série réunit ses saisons, ses épisodes et ta progression. Marque chaque épisode vu. Si tu as pris de l’avance, marque d’un coup un épisode et tous les précédents.

Quoi regarder, et quand
L’accueil rassemble ce qu’il te reste à rattraper, et tu peux y marquer le prochain épisode vu. La vue calendrier classe les sorties mois par mois. Avec le digest quotidien, une notification te donne le matin les films et les prochains épisodes de ton suivi qui sortent dans la journée.

Ta bibliothèque
Tu y retrouves tout ce que tu as vu. Les titres abandonnés ont leur propre étagère. Donne une note sur cinq étoiles, avec quelques mots si tu veux. Des compteurs affichent le nombre de films, de séries et d’épisodes vus, ainsi que ta note moyenne.

Avec tes amis
Trouve tes amis par leur pseudo et envoie-leur une demande. Une fois la demande acceptée, chacun voit l’activité de l’autre, sauf si elle est masquée. Recommande un titre à un ami avec un petit message, et relance-le plus tard si tu veux. Quand c’est toi qui reçois une recommandation, ajoute le titre à ta liste ou réponds « Pas pour moi ».

Si tu as un NAS
Relie tes propres Radarr (films) et Sonarr (séries), puis lance un téléchargement depuis la fiche d’un titre en choisissant son profil de qualité. Tu peux aussi être prévenu quand un téléchargement est terminé. Tout le reste de l’app fonctionne sans NAS.

À ta façon
L’app parle français et anglais. Choisis un thème clair ou sombre, un affichage confortable ou plus dense, et les notifications que tu veux recevoir.

Il te faut un compte pour utiliser Ostensibly. L’app ne permet pas de regarder des films ni des épisodes.

Les informations sur les films et les séries viennent de TMDB. Cette application utilise TMDB et les API de TMDB, mais elle n’est ni soutenue, ni certifiée, ni approuvée de quelque manière que ce soit par TMDB.
```

## Where the limits come from

Read on 2026-12-26. A line break counts as one character.

| Field                                                  | Limit                                              | Page                                                                                                                                          |
| ------------------------------------------------------ | -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| App Store name, subtitle                               | 30 characters each                                 | [App and compliance information](https://developer.apple.com/help/app-store-connect/reference/app-information/app-and-compliance-information) |
| App Store promotional text, description                | 170 and 4,000 characters                           | [Platform version information](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information)     |
| App Store keywords                                     | 100 bytes, each keyword longer than two characters | The same page                                                                                                                                 |
| Google Play title, short description, full description | 30, 80 and 4,000 characters                        | [Create and set up your app](https://support.google.com/googleplay/android-developer/answer/9859152?hl=en)                                    |

Apple's [product page guide](https://developer.apple.com/app-store/product-page/) gives the keyword limit as 100 characters, not bytes. An accented letter is two bytes, so the keywords here fit the stricter limit. "TV" alone is too short to be a keyword.

The TMDB sentence is the notice of section 3 in its [API terms](https://www.themoviedb.org/api-terms-of-use), with "application" chosen among the words it offers. The French one is a translation.

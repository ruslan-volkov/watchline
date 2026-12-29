// PROTOTYPE, throwaway: L, "Board" (issue #459, round 3). Orbit II's look, navigation and Media page
// around a Home and a Lists that use a desktop's width: time and Status run left to right as columns.
//
// Home: four columns, Catch up | Out now | This week | Later. Each is a stack of small cards under
//    their dates. The page scrolls and the columns stay aligned at the top; only Later folds (after
//    six dates) and Catch up (after five titles). An empty column keeps its place with one quiet
//    line; Catch up alone disappears when empty. Marking today's Episode moves its card to the right.
//    From 640px to 1079px the columns sit two by two; below, one flow with four jumps at the top,
//    Catch up last.
// Lists form: a board. Four lanes: Now watching, Plan to watch, Completed, and Paused over Dropped.
//    A card's Status control moves it (dragging does too, and is never needed). A lane folds after
//    six cards; `q.list` names the lane that is unfolded, `all` unfolds every one. A table behind
//    the switch (`q.as=table`) is Orbit II's rows for the list `q.list` names, with the six lists
//    as pills and "Sort by". Under 1080px the six pills pick the one lane that shows.
// Counters: one line above the board (Episodes, Series, Movies, average Rating), a dot of the fade
//    before each.
// A busy day: its date is written once with "5 titles", and its cards are joined into one block,
//    by name, each with its own Mark. Today's block is the only thing in yellow: a yellow cap and a
//    ring. No hero, no mark, no display-size word: the largest type is `.o-h1`.
import '../orbit2/style.css';
import './style.css';

import { Shell } from '../orbit2';
import { Home } from './Home';
import { Lists } from './Lists';

export default function Board() {
  return <Shell Home={Home} Lists={Lists} />;
}

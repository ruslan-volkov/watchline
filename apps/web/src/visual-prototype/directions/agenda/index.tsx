// PROTOTYPE, throwaway: J, "Agenda" (issue #459, round 3). Matinee II's Home, quiet, in Orbit II's
// look: "Today" as an ordinary heading over equal cards, then the Timeline as an agenda on a rail.
//
// Orbit II's navigation and Media page are untouched. The answers:
// 1. Lists: posters first, Orbit II's capsule rows behind the switch (`as=table`). The six views
//    are one strip of tabs with their counts. Under a poster, a view that holds one Status writes
//    it as plain text with its arrow; Paused and Everything keep the coloured pills.
// 2. The counters are one line over the "Lists" heading (a dot of the fading arm, the number, its
//    name), where Home has the date.
// 3. A busy day. Today: equal cards by name, three to a row (four make two rows of two), wrapping;
//    past six the rest wait behind "Show all 9 out today". On the rail: the date once, in its bead,
//    with the count on it, over one card of rows; past six rows the day folds to five and "Show 4
//    more from this day". Further than two weeks off: one date and its count over its posters.
//    As months it is Orbit II's tray. `today=9`, `later=8` and `in=3` in the address try counts.
import '../orbit2/style.css';
import './style.css';

import { Shell } from '../orbit2';
import { Home } from './Home';
import { Lists } from './Lists';

export default function Agenda() {
  return <Shell Home={Home} Lists={Lists} />;
}

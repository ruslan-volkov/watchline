// PROTOTYPE, throwaway: N, "Bento" (issue #459, round 3). Orbit II's look, navigation and Media page
// around another Home and Lists. Home is a dashboard of tiles on three columns, each tile one job
// and as tall as what it holds; Lists is a rail of views with a wall of posters beside it.
//
// Home reads in this order, for the eye, the keyboard and a screen reader: Today, Still to watch,
// Next 7 days, Later (the Timeline, two columns wide), then Library, Catch up, From friends (the
// third column). Two tile widths, three grounds: the card, the tint (Library) and aubergine for
// Today alone. Under 1000px the third column lies under the Timeline; under 640px it is one column.
//
// The answers:
// 1. Lists: posters first, as a wall of five across beside the rail; Orbit II's capsule rows are
//    behind the rail's switch (`as=table`). The rail holds the six views with their counts, the
//    sort and the switch, and under 900px becomes a row of pills above the entries.
// 2. The Library's counters live in the Library tile on Home, which is also the way to Lists. On
//    Lists they are repeated small, at the foot of the rail.
// 3. A busy day: Today holds every title out today as an equal ticket (poster, title, Episode line,
//    Progress, its own Mark), by name: one, two or three share a row, four go two and two, five or
//    more fill rows of three, nine is three by three. Elsewhere a date is written once, with "2
//    titles" on it when titles share it (Still to watch, Next 7 days), and in Later a date's
//    posters stand side by side under its one rule. As months: Orbit II's.
import '../orbit2/style.css';
import './style.css';

import { Shell } from '../orbit2';
import { Home } from './Home';
import { Lists } from './Lists';

export default function Bento() {
  return <Shell Home={Home} Lists={Lists} />;
}

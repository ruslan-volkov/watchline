// PROTOTYPE, throwaway: M, "Split" (issue #459, round 3). Orbit II's look, navigation and Media page
// around another Home and Lists.
//
// Two panes: what is on, and the chosen title beside it. Console's table and side panel, as the one
// layout for everybody instead of a second mode.
//
// 1. Lists: one table, sorted from its column headings, with the same pane beside it. No posters
//    behind a switch (`q.as` is ignored): the pane already shows the chosen poster large, and one
//    form of the page is what makes this cheaper than Console as a mode.
// 2. The Library's counters: one line of text under the "Lists" heading.
// 3. A busy day: adjacent rows of one size under one date, which carries their count. Today comes
//    first, on the only card of the agenda.
import '../orbit2/style.css';
import './style.css';

import { Shell } from '../orbit2';
import { Home } from './Home';
import { Lists } from './Lists';

export default function Split() {
  return <Shell Home={Home} Lists={Lists} />;
}

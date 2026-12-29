// PROTOTYPE, throwaway: K, "Shelves" (issue #459, round 3). Orbit II's look, navigation and Media page
// around another Home and Lists: posters lead, on sideways shelves in the order of their dates.
//
// Lists: posters only, no table and no switch. "Everything" is a shelf per Status with "See all"; any
// other view is a wall. Rows and columns are what the Console layout is for, and the line under each
// poster already says what the view is about.
// The Library's counters: one line in the page head, beside the title.
// A busy day: one date label and its number, on a bracket over all of that day's posters, by name and at
// one size. Today is its own shelf, so its number is in the page's title.
import '../orbit2/style.css';
import './style.css';

import { Shell } from '../orbit2';
import { Home } from './Home';
import { Lists } from './Lists';

export default function Shelves() {
  return <Shell Home={Home} Lists={Lists} />;
}

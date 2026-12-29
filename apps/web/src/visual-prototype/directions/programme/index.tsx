// PROTOTYPE, throwaway: the "programme" direction of issue #459. A printed film festival programme:
// two inks on cream paper, Fraunces set large, rules and columns, no cards, shadows or round boxes.
//
// 1. Lists: a table only, a typeset index with no posters in its rows. The poster of the row under
//    the pointer or the focus is printed in the margin, beside the index.
// 2. Media: an article. A headline across the page, the overview as a standfirst, the entry as a
//    margin column. Seasons are numbered chapters, all open, set in two columns. Nothing folds.
// 3. The counters: a line of big numerals across the top of Lists.
// Navigation: a masthead. The written logo is centred between the date and the account, with the
// sections in a ruled row under it that stays on screen. Media Search is a section, and its page is
// one very large input. Under 900px: a small header and a bottom bar.
// Posters: in colour once it is out, in one ink (aubergine) until then.
import './style.css';
import { useNav } from '../../kit';
import { Home } from './Home';
import { Lists } from './Lists';
import { Footer, Masthead, TabBar } from './Masthead';
import { MediaPage } from './Media';
import { Search } from './Search';

function Elsewhere() {
  const { page } = useNav();
  return (
    <section className="p-elsewhere">
      <h1 className="p-headline">{page === 'friends' ? 'Friends' : 'Recommendations'}</h1>
      <p className="p-standfirst">On the phone app for now, and coming to the web.</p>
    </section>
  );
}

const pages: Record<string, () => React.ReactNode> = {
  home: Home,
  lists: Lists,
  media: MediaPage,
  search: Search,
};

export default function Programme() {
  const { page } = useNav();
  const Page = pages[page] ?? Elsewhere;
  return (
    <div className="p-paper">
      <Masthead />
      <main className="p-sheet">
        <Page />
      </main>
      <Footer />
      <TabBar />
    </div>
  );
}

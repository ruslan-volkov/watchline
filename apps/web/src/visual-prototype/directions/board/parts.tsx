// PROTOTYPE, throwaway: what Board's Home and Lists share.
import { useEffect, useState } from 'react';

/** Does the window match? Used where the order of the columns in the page changes with the width. */
export function useMedia(query: string) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const read = () => setMatches(media.matches);
    read();
    media.addEventListener('change', read);
    return () => media.removeEventListener('change', read);
  }, [query]);
  return matches;
}

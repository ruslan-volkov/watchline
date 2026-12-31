import { useEffect } from 'react';

import { announce } from './announcements';

export function useAnnouncement(text: string | null) {
  useEffect(() => {
    if (text) announce(text);
  }, [text]);
}

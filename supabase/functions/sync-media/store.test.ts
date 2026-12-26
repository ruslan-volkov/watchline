import { createClient } from '@supabase/supabase-js';

import { supabaseMediaStore } from './store';

const MAX_ROWS = 1000;

function storeOver(pageOf: (offset: number, limit: number) => string[]) {
  const asked: string[] = [];
  const admin = createClient('http://localhost', 'service-key', {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (input) => {
        const { pathname, searchParams } = new URL(String(input));
        asked.push(pathname);
        const limit = Math.min(Number(searchParams.get('limit') ?? MAX_ROWS), MAX_ROWS);
        const page = pageOf(Number(searchParams.get('offset') ?? 0), limit);
        return new Response(JSON.stringify(page), {
          headers: { 'Content-Type': 'application/json' },
        });
      },
    },
  });
  return { store: supabaseMediaStore(admin), asked };
}

describe('the Media due for a scheduled run', () => {
  it('are all read past the 1000 rows the Data API answers with, in the order it gave', async () => {
    const due = Array.from({ length: 1001 }, (_, i) => `media-${i}`);
    const { store, asked } = storeOver((offset, limit) => due.slice(offset, offset + limit));

    await expect(store.due('nightly')).resolves.toEqual(due);
    expect(asked).toEqual(Array(3).fill('/rest/v1/rpc/due_media'));
  });

  it('are listed once when a Media tracked between two pages pushes one onto the next', async () => {
    const due = Array.from({ length: 501 }, (_, i) => `media-${i}`);
    const { store } = storeOver((offset, limit) =>
      (offset === 0 ? due : ['just-tracked', ...due]).slice(offset, offset + limit),
    );

    await expect(store.due('nightly')).resolves.toEqual(due);
  });
});

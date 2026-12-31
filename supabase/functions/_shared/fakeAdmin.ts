import { createClient } from '@supabase/supabase-js';

import { type Answer, fakeFetch, jsonReply } from './fakeFetch';

export function fakeAdmin(answer: Answer) {
  const { fetch, requests } = fakeFetch(answer);
  const admin = createClient('http://localhost', 'service-key', {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch },
  });
  return { admin, requests };
}

const MAX_ROWS = 1000;

export function adminReading(rows: unknown[] | ((offset: number) => unknown[])) {
  const { admin, requests } = fakeAdmin(({ url }) => {
    const offset = Number(url.searchParams.get('offset') ?? 0);
    const limit = Math.min(Number(url.searchParams.get('limit') ?? MAX_ROWS), MAX_ROWS);
    const stored = typeof rows === 'function' ? rows(offset) : rows;
    return jsonReply(stored.slice(offset, offset + limit));
  });
  const reads = () =>
    requests.map(({ url, body }) => ({
      path: url.pathname,
      ...(body === undefined ? {} : { args: body }),
      query: Object.fromEntries(url.searchParams),
    }));
  return { admin, reads };
}

export const adminFailing = (message: string) =>
  fakeAdmin(() => jsonReply({ code: '57014', message, details: null, hint: null }, { status: 500 }))
    .admin;

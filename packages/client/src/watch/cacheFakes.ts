import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, createElement, type ReactElement, type ReactNode } from 'react';
import type { Root } from 'react-dom/client';

import { ClientProvider, type MediaProvider } from '@watchline/client';
import { type Answer, fakeFetch, stalled } from '@watchline/functions/_shared/fakeFetch';
import { newClientInEachTest } from '../fakeClient';

const newClient = newClientInEachTest();

function withSeededCache(
  seed: (qc: QueryClient) => void,
  answer: Answer = stalled,
  now: () => Date = () => new Date('2026-06-15T12:00:00Z'),
): (children: ReactNode) => ReactNode {
  const qc = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  seed(qc);
  global.fetch = fakeFetch(answer).fetch;
  const client = newClient();
  return (children) =>
    createElement(
      QueryClientProvider,
      { client: qc },
      createElement(ClientProvider, {
        client,
        supabaseUrl: 'http://localhost',
        catalogue: {} as MediaProvider,
        track: jest.fn(),
        session: { userId: 'user-1', timeZone: null },
        language: 'en',
        now,
        children,
      }),
    );
}

export async function renderWithSeededCache(
  root: Root,
  element: ReactElement,
  seed: (qc: QueryClient) => void,
  answer: Answer = stalled,
) {
  const wrap = withSeededCache(seed, answer);
  await act(async () => root.render(wrap(element)));
}

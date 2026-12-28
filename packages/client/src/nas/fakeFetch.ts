import { fakeFetch, jsonReply } from '../../../../supabase/functions/_shared/fakeFetch';

export interface Call {
  method: string;
  path: string;
  body?: unknown;
}

export class NotJson {
  constructor(readonly text: string) {}
}

export function fakeArr(handler: (call: Call) => unknown): Call[] {
  const calls: Call[] = [];
  const { fetch } = fakeFetch(({ method, url, body }) => {
    const call = { method, path: url.pathname.replace('/api/v3', '') + url.search, body };
    calls.push(call);
    const answer = handler(call);
    return answer instanceof NotJson ? new Response(answer.text) : jsonReply(answer);
  });
  global.fetch = jest.fn(fetch);
  return calls;
}

export const config = {
  url: 'http://nas:7878',
  apiKey: 'key',
  qualityProfileId: 4,
  rootFolderPath: '/data/media',
};

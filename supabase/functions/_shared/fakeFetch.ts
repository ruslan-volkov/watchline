type Fetch = typeof globalThis.fetch;

export interface SentRequest {
  url: URL;
  method: string;
  headers: Headers;
  body: unknown;
  signal: AbortSignal | null | undefined;
}

export type Answer = (request: SentRequest) => Response | Promise<Response>;

export function fakeFetch(answer: Answer): { fetch: Fetch; requests: SentRequest[] } {
  const requests: SentRequest[] = [];
  const fetch: Fetch = async (input, init) => {
    const request = sentRequest(input, init);
    requests.push(request);
    return answer(request);
  };
  return { fetch, requests };
}

export const jsonReply = (body: unknown, { status = 200, headers = {} }: ReplyInit = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });

interface ReplyInit {
  status?: number;
  headers?: Record<string, string>;
}

export const stalled: Answer = ({ signal }) =>
  new Promise((_resolve, reject) => onAbort(signal, reject));

export const stalledBody: Answer = ({ signal }) =>
  new Response(
    new ReadableStream({
      start: (controller) => onAbort(signal, (reason) => controller.error(reason)),
    }),
  );

function sentRequest(...[input, init]: Parameters<Fetch>): SentRequest {
  if (typeof input !== 'string' && !(input instanceof URL)) {
    throw new Error('fakeFetch reads a URL and its init, not a Request');
  }
  return {
    url: new URL(input),
    method: init?.method ?? 'GET',
    headers: new Headers(init?.headers),
    body: typeof init?.body === 'string' && init.body ? JSON.parse(init.body) : undefined,
    signal: init?.signal,
  };
}

function onAbort(signal: AbortSignal | null | undefined, stop: (reason: unknown) => void) {
  if (signal?.aborted) stop(signal.reason);
  signal?.addEventListener('abort', () => stop(signal.reason));
}

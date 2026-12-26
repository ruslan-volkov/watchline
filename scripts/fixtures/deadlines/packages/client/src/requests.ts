export async function endless(url: string, doFetch: typeof fetch) {
  await fetch(url);
  await globalThis.fetch(url, { method: 'GET' });
  await doFetch(url, { headers: { 'x-signal': 'yes' } });
}

export async function withDeadline(url: string, doFetch: typeof fetch, signal: AbortSignal) {
  await fetch(url, { signal: AbortSignal.timeout(1000) });
  await fetch(url, { method: 'GET', signal });
  await doFetch(url, { signal, method: 'GET' });
}

export const passedOn: typeof fetch = (input, init) => fetch(input, init);
export const passedOnWithHeaders: typeof fetch = (input, init) =>
  fetch(input, { ...init, headers: {} });
export const notARequest = (catalogue: { fetch(id: string): unknown }) => catalogue.fetch('1');

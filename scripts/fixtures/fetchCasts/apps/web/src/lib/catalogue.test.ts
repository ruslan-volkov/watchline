const fetchMock = jest.fn();
const body: unknown = '{}';

global.fetch = fetchMock as never;
globalThis.fetch = (async () => ({ ok: true })) as unknown as typeof globalThis.fetch;
const bare = fetchMock as typeof fetch;
const angled = <typeof fetch>fetchMock;

const text = body as string;
global.fetch = realFetch;

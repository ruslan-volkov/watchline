import { fakeFetch, jsonReply, stalled, stalledBody } from './fakeFetch';

const URL_ASKED = 'https://api.example.com/items?page=2';

describe('the fake fetch', () => {
  it('answers with a real Response, whose body can be read only once', async () => {
    const { fetch } = fakeFetch(() => jsonReply({ id: 1 }, { status: 503 }));

    const reply = await fetch(URL_ASKED);

    expect(reply).toBeInstanceOf(Response);
    expect(reply).toMatchObject({ ok: false, status: 503 });
    expect(reply.headers.get('Content-Type')).toBe('application/json');
    expect(await reply.json()).toEqual({ id: 1 });
    await expect(reply.text()).rejects.toThrow(/already been read/);
  });

  it('keeps each request as it was sent', async () => {
    const { fetch, requests } = fakeFetch(() => jsonReply({}));
    const { signal } = new AbortController();

    await fetch(URL_ASKED);
    await fetch(new URL(URL_ASKED), {
      method: 'POST',
      headers: { Authorization: 'Bearer t' },
      body: '{"id":1}',
      signal,
    });

    const [read, write] = requests;
    expect(read).toMatchObject({ method: 'GET', body: undefined, signal: undefined });
    expect(read.url.href).toBe(URL_ASKED);
    expect(write).toMatchObject({ method: 'POST', body: { id: 1 } });
    expect(write.headers.get('authorization')).toBe('Bearer t');
    expect(write.signal).toBe(signal);
  });

  it('rejects when the answer throws, and still keeps the request', async () => {
    const { fetch, requests } = fakeFetch(() => {
      throw new TypeError('connection refused');
    });

    await expect(fetch(URL_ASKED)).rejects.toThrow('connection refused');
    expect(requests).toHaveLength(1);
  });

  it('refuses a Request object, which it would otherwise record without its method or body', async () => {
    const { fetch } = fakeFetch(() => jsonReply({}));

    await expect(fetch(new Request(URL_ASKED, { method: 'POST' }))).rejects.toThrow(/Request/);
  });

  it('stalls until the signal aborts, before the headers or in the body', async () => {
    const waiting = new AbortController();
    const noAnswer = fakeFetch(stalled).fetch(URL_ASKED, { signal: waiting.signal });
    const { signal } = waiting;
    const noBody = (await fakeFetch(stalledBody).fetch(URL_ASKED, { signal })).text();

    waiting.abort(new Error('gave up'));

    await expect(noAnswer).rejects.toThrow('gave up');
    await expect(noBody).rejects.toThrow('gave up');
  });

  it('rejects at once when the signal has already aborted', async () => {
    const signal = AbortSignal.abort(new Error('too late'));

    await expect(fakeFetch(stalled).fetch(URL_ASKED, { signal })).rejects.toThrow('too late');
  });
});

import { withCors } from './cors';

const ok = async () => new Response('{"ok":true}', { status: 200 });

describe('withCors', () => {
  it("answers a browser's preflight itself, without calling the handler", async () => {
    const handler = jest.fn(ok);
    const res = await withCors(
      handler,
      'POST',
    )(new Request('http://localhost/sync-media', { method: 'OPTIONS' }));

    expect(res.status).toBe(204);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('*');
    expect(res.headers.get('Access-Control-Allow-Methods')).toBe('POST, OPTIONS');
    expect(res.headers.get('Access-Control-Allow-Headers')).toMatch(/authorization.*apikey/);
    expect(res.headers.get('Access-Control-Allow-Headers')).toContain('x-analytics-consent');
    expect(handler).not.toHaveBeenCalled();
  });

  it("lets the browser read the handler's answer, errors included", async () => {
    const refused = async () => new Response('{"error":"unauthorized"}', { status: 401 });
    const res = await withCors(
      refused,
      'POST',
    )(new Request('http://localhost/sync-media', { method: 'POST' }));

    expect(res.status).toBe(401);
    expect(await res.text()).toBe('{"error":"unauthorized"}');
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('*');
  });
});

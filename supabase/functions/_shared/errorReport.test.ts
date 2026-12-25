import { createErrorReporter, type ErrorReportRuntime } from './errorReport';

const DEPLOYED = { POSTHOG_KEY: 'phc_test', APP_ENV: 'staging', SB_EXECUTION_ID: 'exec-1' };

function runtime(vars: Record<string, string> = DEPLOYED) {
  const sent: { url: string; body: Record<string, unknown> }[] = [];
  const work: Promise<unknown>[] = [];
  const fetch = jest.fn(async (url: string | URL | Request, init?: RequestInit) => {
    sent.push({ url: String(url), body: JSON.parse(String(init?.body)) });
    return new Response('{"status":"Ok"}');
  });
  const deps: ErrorReportRuntime = {
    env: (name) => vars[name],
    fetch: fetch as unknown as typeof globalThis.fetch,
    waitUntil: (promise) => {
      work.push(promise);
    },
    newId: () => 'random-id',
  };
  const settled = async () => {
    await Promise.all(work);
    return sent;
  };
  return { deps, fetch, work, settled };
}

function thrownAt(stack: string[], message = 'TMDB_ACCESS_TOKEN is not set') {
  const error = new Error(message);
  error.stack = [`Error: ${message}`, ...stack.map((line) => `    at ${line}`)].join('\n');
  return error;
}

function callFrom(consent?: string) {
  return new Request('http://localhost/sync-media', {
    method: 'POST',
    headers: consent === undefined ? {} : { 'x-analytics-consent': consent },
  });
}

describe('an Error Report from an Edge Function', () => {
  it('posts one $exception event to PostHog EU after the response', async () => {
    const { deps, fetch, work, settled } = runtime();
    const report = createErrorReporter('sync-media', deps);

    report(thrownAt(['handle (file:///var/tmp/functions/sync-media/index.ts:40:5)']), {
      status: 500,
    });

    expect(work).toHaveLength(1);
    const [sent] = await settled();
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(sent.url).toBe('https://eu.i.posthog.com/i/v0/e/');
    expect(sent.body).toMatchObject({ api_key: 'phc_test', event: '$exception' });
  });

  it('carries the exception as posthog-node does, with the function, status and execution', async () => {
    const { deps, settled } = runtime();

    createErrorReporter('sync-media', deps)(
      thrownAt(['requiredEnv (file:///var/tmp/functions/_shared/env.ts:9:21)']),
      { status: 500, properties: { media_id: 'm1', due: 12 } },
    );

    const [{ body }] = await settled();
    expect(body.properties).toEqual({
      $exception_list: [
        {
          type: 'Error',
          value: 'TMDB_ACCESS_TOKEN is not set',
          mechanism: { type: 'generic', handled: true, synthetic: false },
          stacktrace: {
            type: 'raw',
            frames: [
              {
                filename: '_shared/env.ts',
                function: 'requiredEnv',
                lineno: 9,
                colno: 21,
                in_app: true,
                platform: 'node:javascript',
              },
            ],
          },
        },
      ],
      $exception_level: 'error',
      $geoip_disable: true,
      $process_person_profile: false,
      function_name: 'sync-media',
      status: 500,
      app_env: 'staging',
      execution_id: 'exec-1',
      media_id: 'm1',
      due: 12,
    });
  });

  it('lists the frames oldest first', async () => {
    const { deps, settled } = runtime();

    createErrorReporter('sync-media', deps)(
      thrownAt([
        'requiredEnv (file:///var/tmp/functions/_shared/env.ts:9:21)',
        'async handle (file:///var/tmp/functions/sync-media/index.ts:40:5)',
      ]),
      { status: 500 },
    );

    const [{ body }] = await settled();
    expect(framesOf(body).map((f) => [f.function, f.filename])).toEqual([
      ['handle', 'sync-media/index.ts'],
      ['requiredEnv', '_shared/env.ts'],
    ]);
  });

  it('names a file the same way whatever path the runtime gives it', async () => {
    const { deps, settled } = runtime();
    const report = createErrorReporter('catalogue', deps);

    report(thrownAt(['f (file:///var/tmp/sb-compile-edge-runtime/functions/_shared/env.ts:1:2)']), {
      status: 500,
    });
    report(thrownAt(['f (var/tmp/sb-compile-edge-runtime/functions/_shared/env.ts:1:2)']), {
      status: 500,
    });
    report(thrownAt(['file:///home/me/watchline/supabase/functions/_shared/env.ts:1:2']), {
      status: 500,
    });

    const reports = await settled();
    expect(reports.map(({ body }) => framesOf(body)[0].filename)).toEqual([
      '_shared/env.ts',
      '_shared/env.ts',
      '_shared/env.ts',
    ]);
  });

  it("marks the runtime's own frames and the dependencies' frames as not in the app", async () => {
    const { deps, settled } = runtime();

    createErrorReporter('catalogue', deps)(
      thrownAt([
        'Object.handler (file:///var/tmp/sb-compile-edge-runtime/node_modules/localhost/@supabase/supabase-js/2.49.1/dist/main.js:1:200)',
        'ext:runtime/http.js:12:3',
        'handle (file:///var/tmp/functions/catalogue/index.ts:40:5)',
      ]),
      { status: 500 },
    );

    const [{ body }] = await settled();
    expect(framesOf(body).map((f) => [f.filename, f.function, f.in_app])).toEqual([
      ['catalogue/index.ts', 'handle', true],
      ['ext:runtime/http.js', '?', false],
      [
        '/var/tmp/sb-compile-edge-runtime/node_modules/localhost/@supabase/supabase-js/2.49.1/dist/main.js',
        'Object.handler',
        false,
      ],
    ]);
  });

  it('masks email addresses and quoted values in the message', async () => {
    const { deps, settled } = runtime();

    createErrorReporter('delete-account', deps)(
      new Error('No user ana@example.com with name "Ana Lopez" or \'ana\''),
      { status: 500 },
    );

    const [{ body }] = await settled();
    expect(exceptionOf(body).value).toBe('No user [email] with name "[value]" or \'[value]\'');
  });

  it('reports a thrown non-Error by its message', async () => {
    const { deps, settled } = runtime();

    createErrorReporter('delete-account', deps)(
      { message: 'permission denied for table profiles', code: '42501' },
      { status: 500 },
    );

    const [{ body }] = await settled();
    expect(exceptionOf(body)).toMatchObject({
      type: 'Error',
      value: 'permission denied for table profiles',
      stacktrace: { type: 'raw', frames: [] },
    });
  });

  it('leaves the execution id out when served locally, where the runtime has none', async () => {
    const { deps, settled } = runtime({ POSTHOG_KEY: 'phc_test', APP_ENV: 'development' });

    createErrorReporter('catalogue', deps)(new Error('boom'), { status: 500 });

    const [{ body }] = await settled();
    expect(body.properties).not.toHaveProperty('execution_id');
  });

  it('sends nothing without a PostHog key', () => {
    const { deps, fetch, work } = runtime({ APP_ENV: 'development' });

    createErrorReporter('catalogue', deps)(new Error('boom'), {
      status: 500,
      request: callFrom('yes'),
      userId: 'u1',
    });

    expect(fetch).not.toHaveBeenCalled();
    expect(work).toEqual([]);
  });

  it('swallows a failed send: one attempt, no retry', async () => {
    const { deps, fetch, work } = runtime();
    fetch.mockRejectedValueOnce(new Error('offline'));
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);

    createErrorReporter('catalogue', deps)(new Error('boom'), { status: 500 });

    await expect(Promise.all(work)).resolves.toBeDefined();
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(
      expect.stringMatching(/^catalogue: the Error Report was not sent \(Error: offline/),
    );
    warn.mockRestore();
  });
});

describe("an Error Report's identity", () => {
  it('names the caller when their app says they share usage statistics', async () => {
    const { deps, settled } = runtime();

    createErrorReporter('recommend-media', deps)(new Error('boom'), {
      status: 500,
      request: callFrom('yes'),
      userId: 'u1',
    });

    const [{ body }] = await settled();
    expect(body.distinct_id).toBe('u1');
    expect(body.properties).not.toHaveProperty('$process_person_profile');
  });

  it.each([
    ['no', callFrom('no')],
    ['a missing answer', callFrom()],
    ['an unknown answer', callFrom('maybe')],
    ['no request', undefined],
  ])('stays anonymous on %s', async (_answer, request) => {
    const { deps, settled } = runtime();

    createErrorReporter('recommend-media', deps)(new Error('boom'), {
      status: 500,
      request,
      userId: 'u1',
    });

    const [{ body }] = await settled();
    expect(body.distinct_id).toBe('random-id');
    expect(body.properties).toMatchObject({ $process_person_profile: false });
    expect(JSON.stringify(body)).not.toContain('u1');
  });
});

type Frame = { filename: string; function: string; in_app: boolean };

function exceptionOf(body: Record<string, unknown>) {
  const properties = body.properties as { $exception_list: Record<string, unknown>[] };
  return properties.$exception_list[0];
}

function framesOf(body: Record<string, unknown>): Frame[] {
  return (exceptionOf(body).stacktrace as { frames: Frame[] }).frames;
}

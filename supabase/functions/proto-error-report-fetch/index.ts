import { type Ctx, handle } from '../_proto-error-report/shared.ts';

const KEY = Deno.env.get('POSTHOG_KEY') ?? '';
const HOST = Deno.env.get('POSTHOG_HOST') ?? 'https://eu.i.posthog.com';

const FRAME = /^\s*at (?:(.+?) \()?(.+?):(\d+):(\d+)\)?$/;

function frames(stack: string | undefined) {
  return (stack ?? '')
    .split('\n')
    .slice(1)
    .map((line) => FRAME.exec(line))
    .filter((m): m is RegExpExecArray => m !== null)
    .map(([, fn, file, line, col]) => ({
      filename: file,
      function: fn ?? '?',
      lineno: Number(line),
      colno: Number(col),
      in_app: !file.startsWith('ext:') && !file.includes('/node_modules/'),
      platform: 'node:javascript',
    }))
    .reverse();
}

async function send(err: Error, ctx: Ctx) {
  const res = await fetch(`${HOST}/i/v0/e/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      api_key: KEY,
      event: '$exception',
      distinct_id: ctx.distinctId,
      properties: {
        $exception_list: [
          {
            type: err.name,
            value: err.message,
            mechanism: { type: 'generic', handled: true, synthetic: false },
            stacktrace: { type: 'raw', frames: frames(err.stack) },
          },
        ],
        $exception_level: 'error',
        $lib: 'watchline-edge-proto',
        $geoip_disable: true,
        ...ctx.properties,
      },
    }),
  });
  return { status: res.status, body: await res.text() };
}

Deno.serve((req) => handle(req, 'proto-error-report-fetch', send));

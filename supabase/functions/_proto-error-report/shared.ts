export const bootedAt = performance.now();
let served = 0;

export type Mode = 'none' | 'bg' | 'await';

export type Ctx = {
  mode: Mode;
  distinctId: string;
  identified: boolean;
  properties: Record<string, unknown>;
};

declare const EdgeRuntime: { waitUntil(p: Promise<unknown>): void } | undefined;

export function maskMessage(message: string): string {
  return message
    .replace(/[^\s@'"]+@[^\s@'"]+\.[^\s@'"]+/g, '<email>')
    .replace(/(["'«])[^"'»]*(["'»])/g, '$1…$2');
}

function failingWork(): never {
  throw new TypeError(`Could not load title "Le Bureau des Légendes" for a@b.com`);
}

export function makeError(): Error {
  try {
    failingWork();
  } catch (e) {
    const err = e as Error;
    err.message = maskMessage(err.message);
    return err;
  }
}

export function context(req: Request, functionName: string): Ctx {
  const url = new URL(req.url);
  const mode = (url.searchParams.get('mode') ?? 'bg') as Mode;
  const userId = url.searchParams.get('user');
  const identified = req.headers.get('x-watchline-error-identity') === 'granted' && !!userId;
  return {
    mode,
    identified,
    distinctId: identified ? (userId as string) : crypto.randomUUID(),
    properties: {
      function_name: functionName,
      http_status: 500,
      execution_id: Deno.env.get('SB_EXECUTION_ID') ?? null,
      release: 'proto-288',
      app_env: Deno.env.get('APP_ENV') ?? 'staging',
      ...(identified ? {} : { $process_person_profile: false }),
    },
  };
}

export async function handle(
  req: Request,
  functionName: string,
  send: (err: Error, ctx: Ctx) => Promise<unknown>,
): Promise<Response> {
  const t0 = performance.now();
  const cold = served++ === 0;
  const ctx = context(req, functionName);
  const err = makeError();

  let sendMs: number | null = null;
  let sendResult: unknown = null;
  if (ctx.mode === 'await') {
    const s = performance.now();
    sendResult = await send(err, ctx);
    sendMs = performance.now() - s;
  } else if (ctx.mode === 'bg') {
    const p = (async () => {
      const s = performance.now();
      const r = await send(err, ctx);
      console.log(`${functionName}: background send ${Math.round(performance.now() - s)}ms`, r);
    })();
    if (typeof EdgeRuntime !== 'undefined') EdgeRuntime.waitUntil(p);
  }

  return Response.json(
    {
      function: functionName,
      mode: ctx.mode,
      identified: ctx.identified,
      cold,
      boot_ms: Math.round(bootedAt),
      handler_ms: Math.round(performance.now() - t0),
      send_ms: sendMs === null ? null : Math.round(sendMs),
      send_result: sendResult,
      execution_id: ctx.properties.execution_id,
      message_sent: err.message,
    },
    { status: 500 },
  );
}

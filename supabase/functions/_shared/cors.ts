// CORS for the Edge Functions the web app calls from the browser. A hosted project hands a
// browser's preflight to the function itself, unlike the local stack, whose gateway answers
// it: a function without this works on the phone and in local tests, and fails on the web.

type Handler = (req: Request) => Promise<Response>;

/** `handler`, answering the browser's preflight for `methods` and letting it read every answer. */
export function withCors(handler: Handler, methods: string): Handler {
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': `${methods}, OPTIONS`,
    'Access-Control-Allow-Headers': 'authorization, apikey, x-client-info, content-type',
  };
  return async (req) => {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    const res = await handler(req);
    res.headers.set('Access-Control-Allow-Origin', '*');
    return res;
  };
}

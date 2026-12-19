type Handler = (req: Request) => Promise<Response>;

export function withCors(handler: Handler, methods: string): Handler {
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': `${methods}, OPTIONS`,
    'Access-Control-Allow-Headers':
      'authorization, apikey, x-client-info, content-type, x-analytics-consent',
  };
  return async (req) => {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    const res = await handler(req);
    res.headers.set('Access-Control-Allow-Origin', '*');
    return res;
  };
}

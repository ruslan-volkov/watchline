import { fixtureCatalogue } from '../sync-media/fixtureCatalogue.ts';
import { tmdbCatalogue } from '../sync-media/tmdbCatalogue.ts';
import { type CatalogueSource, handleCatalogueRequest } from './handler.ts';

const tmdbToken = Deno.env.get('TMDB_ACCESS_TOKEN');
const catalogue: CatalogueSource = tmdbToken
  ? tmdbCatalogue({ token: tmdbToken })
  : fixtureCatalogue();
if (!tmdbToken) console.log('catalogue: no TMDB_ACCESS_TOKEN, using the fixtures Catalogue');

const utcToday = () => new Date().toISOString().slice(0, 10);

Deno.serve(async (req: Request) => {
  try {
    const res = await handleCatalogueRequest(req, { catalogue, today: utcToday });
    if (res.status === 502) console.error('catalogue: TMDB could not answer', req.url);
    return res;
  } catch (e) {
    console.error('catalogue: failed', req.url, e);
    return new Response(JSON.stringify({ error: 'internal' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
    });
  }
});

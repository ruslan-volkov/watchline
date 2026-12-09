import { fixtureCatalogue } from '../sync-media/fixtureCatalogue.ts';
import { tmdbCatalogue } from '../sync-media/tmdbCatalogue.ts';
import { type CatalogueSource, handleCatalogueRequest } from './handler.ts';

// The TMDB token is this function's secret: the web reaches the Catalogue through here, so
// the token never ships in a browser (docs/adr/0005). Without it the function answers from
// the fixtures, as sync-media does, so local development and CI never call TMDB.
const tmdbToken = Deno.env.get('TMDB_ACCESS_TOKEN');
const catalogue: CatalogueSource = tmdbToken
  ? tmdbCatalogue({ token: tmdbToken })
  : fixtureCatalogue();
if (!tmdbToken) console.log('catalogue: no TMDB_ACCESS_TOKEN, using the fixtures Catalogue');

const utcToday = () => new Date().toISOString().slice(0, 10);

/**
 * Media Search, Trending and Media details for the web, in the Language asked for, with
 * no session needed (see handler.ts for the endpoints). There is no per-IP cap until
 * measurements show abuse.
 */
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

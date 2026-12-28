import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { exactVersion } from './toolVersions';

const repo = path.join(__dirname, '..');
const functionsDir = path.join(repo, 'supabase/functions');
const json = (file: string) => JSON.parse(readFileSync(path.join(repo, file), 'utf8'));

const clientPin: string = json('packages/client/package.json').dependencies.valibot;
const installedSupabaseJs: string =
  json('package-lock.json').packages['node_modules/@supabase/supabase-js'].version;

const edgeFunctions = readdirSync(functionsDir).filter((name) =>
  existsSync(path.join(functionsDir, name, 'index.ts')),
);

describe('the Valibot pins', () => {
  it('pin the client to one exact version', () => {
    expect(clientPin).toMatch(exactVersion);
  });

  it.each(['supabase/functions/sync-media/deno.json', 'supabase/functions/catalogue/deno.json'])(
    'give %s the version the client runs in Jest',
    (file) => {
      expect(json(file).imports.valibot).toBe(`npm:valibot@${clientPin}`);
    },
  );
});

describe('the supabase-js pins', () => {
  it('cover the Edge Functions', () => {
    expect(edgeFunctions).toContain('sync-media');
  });

  it.each(edgeFunctions)('give %s the version package-lock.json installs', (name) => {
    expect(json(`supabase/functions/${name}/deno.json`).imports['@supabase/supabase-js']).toBe(
      `npm:@supabase/supabase-js@${installedSupabaseJs}`,
    );
  });
});

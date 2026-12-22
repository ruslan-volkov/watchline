import { readFileSync } from 'node:fs';
import path from 'node:path';

const repo = path.join(__dirname, '..');
const json = (file: string) => JSON.parse(readFileSync(path.join(repo, file), 'utf8'));

const clientPin: string = json('packages/client/package.json').dependencies.valibot;

describe('the Valibot pins', () => {
  it('pin the client to one exact version', () => {
    expect(clientPin).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it.each(['supabase/functions/sync-media/deno.json', 'supabase/functions/catalogue/deno.json'])(
    'give %s the version the client runs in Jest',
    (file) => {
      expect(json(file).imports.valibot).toBe(`npm:valibot@${clientPin}`);
    },
  );
});

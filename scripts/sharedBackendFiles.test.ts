import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, matchesGlob } from 'node:path';
import { parse } from 'yaml';
import { shipsDatabase } from './databaseDeploy';

const repo = join(__dirname, '..');
const read = (path: string) => readFileSync(join(repo, path), 'utf8');

const { exports: named } = JSON.parse(read('packages/functions/package.json')) as {
  exports: Record<string, string>;
};
const names = Object.keys(named).map((name) => name.replace('./', ''));
const backendFile = (name: string) => `supabase/functions/${name}.ts`;
const shipped = names.filter((name) => !/\/fake[A-Z]/.test(name)).map(backendFile);

const pushPaths = (workflow: string): string[] =>
  parse(read(`.github/workflows/${workflow}`)).on.push.paths;
const notices = (workflow: string, file: string) =>
  pushPaths(workflow).some((glob) => matchesGlob(file, glob));

describe('@watchline/functions', () => {
  it('names every file it holds after an existing backend file', () => {
    const held = readdirSync(join(repo, 'packages/functions/src'), {
      recursive: true,
      encoding: 'utf8',
    }).filter((file) => file.endsWith('.ts'));
    expect(held.map((file) => `./src/${file}`).sort()).toEqual(Object.values(named).sort());
    for (const name of names) {
      expect(named[`./${name}`]).toBe(`./src/${name}.ts`);
      expect(existsSync(join(repo, backendFile(name)))).toBe(true);
    }
  });

  it.each(shipped)('ships the backend and the web when %s changes', (file) => {
    expect(shipsDatabase([file])).toBe(true);
    expect(notices('deploy-supabase.yml', file)).toBe(true);
    expect(notices('deploy-web.yml', file)).toBe(true);
  });
});

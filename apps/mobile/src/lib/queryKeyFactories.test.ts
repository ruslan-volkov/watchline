import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = join(__dirname, '..', '..');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

describe('query keys', () => {
  // A key written out by hand can't be refreshed by its feature's `.all`, and
  // one typo makes a refresh silently miss. Keys live in a feature's *Keys.ts.
  it('are only written out in a feature key factory', () => {
    const offenders = [
      ...sourceFiles(join(root, 'src')),
      ...sourceFiles(join(root, 'app')),
      ...sourceFiles(join(root, '..', '..', 'packages', 'client', 'src')),
    ]
      .filter((path) => !path.endsWith('Keys.ts'))
      .flatMap((path) =>
        readFileSync(path, 'utf8')
          .split('\n')
          .map((line, i) => ({ line, at: `${relative(root, path)}:${i + 1}` }))
          .filter(({ line }) => /queryKey:\s*\[|usePullRefresh\(\s*\[\s*\[/.test(line))
          .map(({ at }) => at),
      );

    expect(offenders).toEqual([]);
  });
});

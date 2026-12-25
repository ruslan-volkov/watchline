import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export type Report = { path: string; text: string };
type Diagnostic = {
  category: string;
  location: { path: string; start: { line: number; column: number }; end: { column: number } };
};

const repo = join(__dirname, '..');
const biome = join(repo, 'node_modules', '.bin', 'biome');

export function lintFixture(name: string): Report[] {
  const dir = mkdtempSync(join(tmpdir(), 'lint-fixture-'));
  try {
    cpSync(join(repo, 'biome.jsonc'), join(dir, 'biome.jsonc'));
    cpSync(join(repo, 'lint'), join(dir, 'lint'), { recursive: true });
    cpSync(join(__dirname, 'fixtures', name), dir, { recursive: true });
    const output = runBiome(dir);
    const { diagnostics } = JSON.parse(output) as { diagnostics: Diagnostic[] };
    return diagnostics
      .filter((diagnostic) => diagnostic.category === 'plugin')
      .sort((a, b) => a.location.start.line - b.location.start.line)
      .map(({ location: { path, start, end } }) => {
        const line = readFileSync(join(dir, path), 'utf8').split('\n')[start.line - 1];
        return { path, text: line.slice(start.column - 1, end.column - 1) };
      });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function runBiome(cwd: string): string {
  const args = ['lint', '--vcs-enabled=false', '--reporter=json', '--max-diagnostics=none', '.'];
  try {
    return execFileSync(biome, args, {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch (error) {
    return (error as { stdout: string }).stdout;
  }
}

export const reportsIn = (reports: Report[], path: string) =>
  reports.filter((report) => report.path === path).map((report) => report.text);

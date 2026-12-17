import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

type Report = { path: string; text: string };
type Diagnostic = {
  category: string;
  location: { path: string; start: { line: number; column: number }; end: { column: number } };
};

const repo = join(__dirname, '..');
const fixture = join(__dirname, 'fixtures', 'hardCodedText');
const biome = join(repo, 'node_modules', '.bin', 'biome');

function lintFixture(): Report[] {
  const dir = mkdtempSync(join(tmpdir(), 'hard-coded-text-'));
  try {
    cpSync(join(repo, 'biome.jsonc'), join(dir, 'biome.jsonc'));
    cpSync(join(repo, 'lint'), join(dir, 'lint'), { recursive: true });
    cpSync(fixture, dir, { recursive: true });
    const output = runBiome(dir);
    const { diagnostics } = JSON.parse(output) as { diagnostics: Diagnostic[] };
    return diagnostics
      .filter((diagnostic) => diagnostic.category === 'plugin')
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

const reportsIn = (reports: Report[], path: string) =>
  reports.filter((report) => report.path === path).map((report) => report.text);

describe('the hard-coded text guard', () => {
  let reports: Report[];

  beforeAll(() => {
    reports = lintFixture();
  });

  it('reports text in JSX, copy props, Alert.alert and copy properties, unless a line is ignored', () => {
    expect(reportsIn(reports, 'apps/web/src/Copy.tsx')).toEqual([
      "'Supprimer ce film ?'",
      "'Annuler'",
      "'Supprimer'",
      "'Mis en pause'",
      "'Réessaie plus tard'",
      "'Vue liste'",
      "'Vue calendrier'",
      '"Valider"',
      "'Fermer'",
      // biome-ignore lint/suspicious/noTemplateCurlyInString: the fixture's template literal, as written
      '`Rechercher dans ${count} films`',
      'Bonjour',
      "'Salut'",
      "'Oui'",
      "'Non'",
      "'Aucun'",
      'Watchline',
    ]);
  });

  it('reports the Android notification channel name on the phone', () => {
    expect(reportsIn(reports, 'apps/mobile/src/channel.ts')).toEqual(["'Notifications Watchline'"]);
  });

  it('reports prose in domain, and leaves its codes alone', () => {
    expect(reportsIn(reports, 'packages/domain/src/status.ts')).toEqual([
      "'Sur le NAS'",
      'Terminé · ',
      "'Date non annoncée'",
    ]);
  });

  it('leaves glyphs, testIDs, t() calls and tests alone', () => {
    expect(reportsIn(reports, 'apps/web/src/Clean.tsx')).toEqual([]);
    expect(reportsIn(reports, 'apps/web/src/Copy.test.tsx')).toEqual([]);
  });
});

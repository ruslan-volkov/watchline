import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { disagreements, exactVersion, isChecked, toolVersions } from './toolVersions';

const repo = path.join(__dirname, '..');
const inThisRepo = toolVersions(
  execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], {
    cwd: repo,
    encoding: 'utf8',
  })
    .split('\0')
    .filter((file) => isChecked(file) && existsSync(path.join(repo, file)))
    .map((file) => ({ path: file, content: readFileSync(path.join(repo, file), 'utf8') })),
);

const workflow = (step: string) => `jobs:\n  build:\n    steps:\n${step}`;
const supabaseStep = (version: string) =>
  workflow(`      - uses: supabase/setup-cli@v1\n        with:\n          version: ${version}\n`);

describe('the tool versions in this repo', () => {
  it.each(['supabase', 'deno', 'hog'])('are found for %s in more than one file', (tool) => {
    const files = inThisRepo.filter((found) => found.tool === tool).map((found) => found.path);
    expect(new Set(files).size).toBeGreaterThan(1);
  });

  it('are exact', () => {
    expect(inThisRepo.filter(({ version }) => !exactVersion.test(version))).toEqual([]);
  });

  it('are the same in every file', () => {
    expect(disagreements(inThisRepo)).toEqual([]);
  });
});

describe('finding tool versions', () => {
  it('names the file that disagrees first', () => {
    const found = toolVersions([
      { path: '.github/workflows/ci.yml', content: supabaseStep('2.0.0') },
      { path: '.github/workflows/mutation.yml', content: supabaseStep('2.0.0') },
      { path: '.github/workflows/new.yml', content: supabaseStep('2.1.0') },
    ]);

    expect(disagreements(found)).toEqual([
      'supabase 2.1.0: .github/workflows/new.yml',
      'supabase 2.0.0: .github/workflows/ci.yml, .github/workflows/mutation.yml',
    ]);
  });

  it('sees a step that leaves the version to the action', () => {
    const content = workflow('      - uses: denoland/setup-deno@v2\n');

    expect(toolVersions([{ path: 'new.yml', content }])).toEqual([
      { tool: 'deno', version: 'no version', path: 'new.yml' },
    ]);
  });

  it.each([
    ['a shell variable', 'HOG_VERSION=1.0.0\nnpm install --global "hog@$HOG_VERSION"'],
    ['a workflow variable', 'env:\n  HOG_VERSION: 1.0.0'],
    ['a dependency', '{ "devDependencies": { "hog": "1.0.0" } }'],
    ['a package installed by name', 'npm install --global hog@1.0.0'],
  ])('sees %s', (_, content) => {
    expect(toolVersions([{ path: 'install.sh', content }])).toEqual([
      { tool: 'hog', version: '1.0.0', path: 'install.sh' },
    ]);
  });
});

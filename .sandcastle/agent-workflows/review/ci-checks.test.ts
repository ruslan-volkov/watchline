import { readFileSync } from 'node:fs';
import * as path from 'node:path';
import { parse } from 'yaml';
import { ciChecks, touchesDatabase } from './ci-checks';

const workflow = (name: string) =>
  readFileSync(path.join(__dirname, '../../../.github/workflows', name), 'utf8');

type Step = { uses?: string; with?: Record<string, unknown> };

describe('ciChecks', () => {
  it("runs what CI's check job runs, without its setup", () => {
    const commands = ciChecks(workflow('ci.yml'), { database: false }).map(
      (check) => check.command,
    );

    expect(commands).toEqual(
      expect.arrayContaining([
        'npx biome ci --error-on-warnings .',
        'npm run check:exports',
        'npm run typecheck:functions',
        'npx jest --ci',
      ]),
    );
    expect(commands).not.toContain('npm ci');
    expect(commands).not.toContain('supabase test db');
  });

  it('adds the database tests, on a database rebuilt from the migrations', () => {
    const commands = ciChecks(workflow('ci.yml'), { database: true }).map((check) => check.command);

    expect(commands.slice(-2)).toEqual(['supabase db reset', 'supabase test db']);
  });

  it('picks up a check added to CI', () => {
    const checks = ciChecks(
      `jobs:
  check:
    steps:
      - uses: actions/checkout@v4
      - run: npm ci
      - name: New rule
        run: npm run check:new
  database:
    steps:
      - run: supabase start -x studio
      - run: supabase test db
`,
      { database: false },
    );

    expect(checks).toEqual([{ name: 'New rule', command: 'npm run check:new' }]);
  });

  it('refuses a ci.yml whose check job is gone, rather than checking nothing', () => {
    expect(() => ciChecks('jobs:\n  lint:\n    steps: []\n', { database: false })).toThrow(
      'ci.yml has no "check" job with commands to run.',
    );
  });
});

describe('the review workflow', () => {
  it('sets up every tool the CI jobs set up, at the same version', () => {
    const steps = (yaml: string, job: string): Step[] => parse(yaml).jobs[job].steps;
    const tools = (list: Step[]) =>
      list
        .filter((step) => step.uses && !step.uses.startsWith('actions/checkout@'))
        .map((step) => ({ uses: step.uses, with: step.with }));

    const ci = [
      ...tools(steps(workflow('ci.yml'), 'check')),
      ...tools(steps(workflow('ci.yml'), 'database')),
    ];

    expect(tools(steps(workflow('agent-review.yml'), 'review'))).toEqual(
      expect.arrayContaining(ci),
    );
  });
});

describe('touchesDatabase', () => {
  it.each([
    [['supabase/migrations/0070_x.sql'], true],
    [['supabase/tests/database/x.test.sql'], true],
    [['supabase/seed.sql'], true],
    [['supabase/functions/sync-media/index.ts'], false],
    [['packages/domain/src/db.ts'], false],
  ])('%j: %s', (paths, expected) => {
    expect(touchesDatabase(paths)).toBe(expected);
  });
});

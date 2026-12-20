import { findComments, isChecked, loosened, lowered, overBaseline } from './comments';

const lines = (path: string, content: string) =>
  findComments(path, content).map((comment) => comment.line);

describe('findComments', () => {
  it('finds line, block and JSX comments in TypeScript, with their line and text', () => {
    const content = [
      '// leading',
      'const a = 1; // trailing',
      '/* block',
      '   over two lines */',
      'const b = <View>{/* jsx */}</View>;',
    ].join('\n');

    expect(findComments('apps/mobile/a.tsx', content)).toEqual([
      { line: 1, text: '// leading' },
      { line: 2, text: '// trailing' },
      { line: 3, text: '/* block\n   over two lines */' },
      { line: 5, text: '/* jsx */' },
    ]);
  });

  it('reads comment markers inside strings, templates, regexes and JSX text as code', () => {
    const content = [
      "const url = 'https://example.com';",
      `const path = \`/* not \${"// a"} comment */\`;`,
      'const slashes = /\\/\\/+/g;',
      'const text = <Text>// shown on screen</Text>;',
    ].join('\n');

    expect(lines('apps/web/src/a.tsx', content)).toEqual([]);
  });

  it('skips directives that tools read', () => {
    const content = [
      '// biome-ignore lint/style/noNonNullAssertion: reason',
      '// @ts-expect-error: reason',
      '// @ts-check',
      '/// <reference types="jest" />',
      '// Stryker disable next-line all',
      '/** @jest-environment jsdom */',
      '// a real comment',
    ].join('\n');

    expect(lines('packages/domain/src/a.ts', content)).toEqual([7]);
  });

  it('finds SQL comments, function bodies included, and leaves strings and quoted names alone', () => {
    const content = [
      '-- a line comment',
      'select \'-- not a comment\', "col--name" from t; -- trailing',
      '/* a block */',
      "create function f() returns text as $$ select '-- body' $$ language sql;",
      'create function g() returns text as $body$ -- inside a body',
      '$body$ language sql;',
    ].join('\n');

    expect(lines('supabase/tests/database/a.test.sql', content)).toEqual([1, 2, 3, 5]);
  });

  it('finds whole-line # comments in YAML and shell, but not a shebang', () => {
    const shell = ['#!/usr/bin/env bash', '# why', 'echo "#1"', '  # indented'].join('\n');

    expect(lines('apps/mobile/scripts/a.sh', shell)).toEqual([2, 4]);
    expect(lines('lefthook.yml', 'jobs:\n  # why\n  - name: biome')).toEqual([2]);
  });
});

describe('isChecked', () => {
  it('checks code, and skips migrations, generated files, copied skills, workflows, prose and data', () => {
    expect(isChecked('apps/mobile/app/index.tsx')).toBe(true);
    expect(isChecked('supabase/tests/database/rls.test.sql')).toBe(true);

    expect(isChecked('supabase/migrations/0001_initial_schema.sql')).toBe(false);
    expect(isChecked('packages/domain/src/db.ts')).toBe(false);
    expect(isChecked('supabase/config.toml')).toBe(false);
    expect(isChecked('.claude/skills/tdd/a.ts')).toBe(false);
    expect(isChecked('.github/workflows/ci.yml')).toBe(false);
    expect(isChecked('.github/actions/setup/action.yml')).toBe(true);
    expect(isChecked('README.md')).toBe(false);
    expect(isChecked('package.json')).toBe(false);
  });
});

describe('the ratchet', () => {
  const baseline = { 'a.ts': 3, 'b.ts': 1 };

  it('reports a file holding more comments than its baseline, and a new file holding any', () => {
    expect(overBaseline({ 'a.ts': 4, 'b.ts': 1, 'c.ts': 2 }, baseline)).toEqual([
      { path: 'a.ts', count: 4, allowed: 3 },
      { path: 'c.ts', count: 2, allowed: 0 },
    ]);
  });

  it('passes a file at or under its baseline', () => {
    expect(overBaseline({ 'a.ts': 3 }, baseline)).toEqual([]);
  });

  it('reports a baseline left above what its file now holds, a deleted file included', () => {
    expect(loosened({ 'a.ts': 2 }, baseline)).toEqual([
      { path: 'a.ts', count: 2, allowed: 3 },
      { path: 'b.ts', count: 0, allowed: 1 },
    ]);
  });

  it('lowers the baseline to the counts, drops files at zero, and never raises one', () => {
    expect(lowered({ 'a.ts': 2, 'b.ts': 5, 'c.ts': 4 }, baseline)).toEqual({
      'a.ts': 2,
      'b.ts': 1,
    });
    expect(lowered({ 'b.ts': 1 }, baseline)).toEqual({ 'b.ts': 1 });
  });
});

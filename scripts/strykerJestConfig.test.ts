import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

type TransformEntry = [string, { presets: unknown[] }];
type FlatConfig = { testEnvironment: string; transform: Record<string, TransformEntry> };

const repo = path.join(__dirname, '..');
const strykerConfig: FlatConfig = require('../jest.stryker.config.js');

const presetsFor = (file: string) => {
  const match = Object.entries(strykerConfig.transform).find(([pattern]) =>
    new RegExp(pattern).test(path.join(repo, file)),
  );
  return match?.[1][1].presets;
};

const testFiles = (directory: string): string[] =>
  readdirSync(path.join(repo, directory), { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.test\.tsx?$/.test(file))
    .map((file) => path.join(directory, file));

describe('the Jest config Stryker runs', () => {
  it('transforms a domain file with the domain transform, which has no React preset', () => {
    expect(presetsFor('packages/domain/src/watch/today.ts')).toEqual(['@babel/preset-typescript']);
  });

  it('transforms a client .tsx file with the client transform', () => {
    expect(presetsFor('packages/client/src/clientContext.tsx')).toEqual([
      '@babel/preset-typescript',
      ['@babel/preset-react', { runtime: 'automatic' }],
    ]);
  });

  it('transforms a file outside both packages that a client test imports', () => {
    expect(presetsFor('supabase/functions/sync-media/fixtures.ts')).toContain(
      '@babel/preset-typescript',
    );
  });

  it('runs the mutated packages in the node environment', () => {
    expect(strykerConfig.testEnvironment).toBe('node');
  });

  it('only lets a test file pick its own environment through one that reports coverage to Stryker', () => {
    const named = [...testFiles('packages/domain/src'), ...testFiles('packages/client/src')]
      .map((file) => readFileSync(path.join(repo, file), 'utf8'))
      .flatMap((source) => /@jest-environment\s+(\S+)/.exec(source)?.[1] ?? []);

    expect(named.length).toBeGreaterThan(0);
    for (const environment of named) {
      expect(environment).toMatch(/^@stryker-mutator\/jest-runner\/jest-env\//);
    }
  });
});

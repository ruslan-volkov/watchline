// What is left out of mutation, in one place: tests, generated code, test doubles, and
// the React side of `packages/client` (hooks and `.tsx`), which has no fast unit tests.
const notMutated = [
  'packages/*/src/**/*.test.ts',
  'packages/*/src/**/*.tsx',
  'packages/client/src/**/use*.ts',
  'packages/client/src/**/*Testing.ts',
  'packages/client/src/nas/fakeFetch.ts',
  'packages/client/src/fakeSupabase.ts',
  'packages/client/src/catalogue/mock.ts',
  'packages/domain/src/db.ts',
];

/** @type {import('@stryker-mutator/api/core').PartialStrykerOptions} */
export default {
  testRunner: 'jest',
  jest: { projectType: 'custom', configFile: 'jest.stryker.config.js' },
  coverageAnalysis: 'perTest',
  mutate: [
    'packages/domain/src/**/*.ts',
    'packages/client/src/**/*.ts',
    ...notMutated.map((glob) => `!${glob}`),
  ],
  ignorePatterns: [
    'apps',
    '/supabase/*',
    '!/supabase/functions',
    '/supabase/functions/*',
    '!/supabase/functions/_shared',
    '!/supabase/functions/sync-media',
    '.sandcastle',
    'docs',
    '.claude',
    '.github',
  ],
  reporters: ['html', 'json', 'clear-text', 'progress'],
  incremental: true,
  incrementalFile: 'reports/stryker-incremental.json',
  thresholds: { break: 46 },
};

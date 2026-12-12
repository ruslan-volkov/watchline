// One Jest run for the whole repo: `npx jest <path>` works from here for any test file.
// Each project only looks under its own rootDir, so the agent worktrees under .claude/
// (stale copies of the app) are never collected.

// TypeScript through Babel, no Expo: for the projects that must run in plain Node.
const typescriptTransform = {
  '\\.ts$': [
    'babel-jest',
    {
      presets: ['@babel/preset-typescript'],
      plugins: ['@babel/plugin-transform-modules-commonjs'],
    },
  ],
};

// The same, for TSX too: for the projects whose modules hold React providers.
const tsxTransform = {
  '\\.tsx?$': [
    'babel-jest',
    {
      presets: ['@babel/preset-typescript', ['@babel/preset-react', { runtime: 'automatic' }]],
      plugins: ['@babel/plugin-transform-modules-commonjs'],
    },
  ],
};

const transformingEffectToo = (transform) => ({
  transformIgnorePatterns: ['/node_modules/(?!effect/)'],
  transform: {
    ...transform,
    'node_modules/effect/.+\\.js$': [
      'babel-jest',
      { plugins: ['@babel/plugin-transform-modules-commonjs'] },
    ],
  },
});

// Node, not jest-expo: the tests prove the package runs without any platform.
const platformFreePackage = (name, transform = typescriptTransform) => ({
  displayName: name,
  rootDir: `<rootDir>/packages/${name}`,
  testEnvironment: 'node',
  ...transformingEffectToo(transform),
  // The package's own name resolves to its source, not through the node_modules symlink:
  // in Stryker's sandbox that symlink points at the unmutated original.
  moduleNameMapper: { [`^@watchline/${name}$`]: '<rootDir>/src/index.ts' },
});

module.exports = {
  projects: [
    '<rootDir>/apps/mobile',
    platformFreePackage('domain'),
    // Its hooks' tests render them, under jsdom.
    platformFreePackage('client', tsxTransform),
    platformFreePackage('i18n'),
    {
      // The web app's pure modules. Its screens have no tests here: a Playwright journey
      // covers them.
      displayName: 'web',
      rootDir: '<rootDir>/apps/web',
      testEnvironment: 'node',
      // TSX too: a pure module may import @watchline/client, whose barrel holds its React
      // providers.
      ...transformingEffectToo(tsxTransform),
    },
    {
      // The Edge Functions' pure modules, kept free of Deno APIs so Jest can test them.
      displayName: 'functions',
      rootDir: '<rootDir>/supabase/functions',
      preset: 'jest-expo',
    },
    {
      displayName: 'sandcastle',
      rootDir: '<rootDir>/.sandcastle',
      testEnvironment: 'node',
      // Sandcastle's own worktrees are checkouts of the repo.
      testPathIgnorePatterns: ['/node_modules/', '<rootDir>/worktrees/'],
      modulePathIgnorePatterns: ['<rootDir>/worktrees/'],
      transform: typescriptTransform,
    },
    {
      // The repo's own checks, run by the pre-commit hook, CI and `npm run check`.
      displayName: 'scripts',
      rootDir: '<rootDir>/scripts',
      testEnvironment: 'node',
      transform: typescriptTransform,
    },
  ],
};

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

module.exports = {
  projects: [
    '<rootDir>/apps/mobile',
    {
      // Node, not jest-expo: the tests prove the package runs without any platform.
      displayName: 'domain',
      rootDir: '<rootDir>/packages/domain',
      testEnvironment: 'node',
      transform: typescriptTransform,
    },
    {
      // Node, not jest-expo: the tests prove the package runs without any platform.
      displayName: 'client',
      rootDir: '<rootDir>/packages/client',
      testEnvironment: 'node',
      transform: typescriptTransform,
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
  ],
};

// One Jest run for the whole repo: `npx jest <path>` works from here for any test file.
// Each project only looks under its own rootDir, so the agent worktrees under .claude/
// (stale copies of the app) are never collected.
module.exports = {
  projects: [
    '<rootDir>/apps/mobile',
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
      transform: {
        '\\.ts$': [
          'babel-jest',
          {
            presets: ['@babel/preset-typescript'],
            plugins: ['@babel/plugin-transform-modules-commonjs'],
          },
        ],
      },
    },
  ],
};

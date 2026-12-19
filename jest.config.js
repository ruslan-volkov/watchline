// Each project only looks under its own rootDir, so the agent worktrees under .claude/
// (stale copies of the app) are never collected.

const typescriptTransform = {
  '\\.ts$': [
    'babel-jest',
    {
      presets: ['@babel/preset-typescript'],
      plugins: ['@babel/plugin-transform-modules-commonjs'],
    },
  ],
};

const tsxTransform = {
  '\\.tsx?$': [
    'babel-jest',
    {
      presets: ['@babel/preset-typescript', ['@babel/preset-react', { runtime: 'automatic' }]],
      plugins: ['@babel/plugin-transform-modules-commonjs'],
    },
  ],
};

const platformFreePackage = (name, transform = typescriptTransform) => ({
  displayName: name,
  rootDir: `<rootDir>/packages/${name}`,
  testEnvironment: 'node',
  transform,
  moduleNameMapper: { [`^@watchline/${name}$`]: '<rootDir>/src/index.ts' },
});

module.exports = {
  projects: [
    '<rootDir>/apps/mobile',
    platformFreePackage('domain'),
    platformFreePackage('client', tsxTransform),
    platformFreePackage('i18n'),
    {
      displayName: 'web',
      rootDir: '<rootDir>/apps/web',
      testEnvironment: 'node',
      testMatch: ['**/*.test.ts'],
      transform: tsxTransform,
    },
    {
      displayName: 'web-dom',
      rootDir: '<rootDir>/apps/web',
      testEnvironment: 'jsdom',
      testMatch: ['**/*.test.tsx'],
      transform: tsxTransform,
    },
    {
      displayName: 'functions',
      rootDir: '<rootDir>/supabase/functions',
      preset: 'jest-expo',
    },
    {
      displayName: 'sandcastle',
      rootDir: '<rootDir>/.sandcastle',
      testEnvironment: 'node',
      testPathIgnorePatterns: ['/node_modules/', '<rootDir>/worktrees/'],
      modulePathIgnorePatterns: ['<rootDir>/worktrees/'],
      transform: typescriptTransform,
    },
    {
      displayName: 'scripts',
      rootDir: '<rootDir>/scripts',
      testEnvironment: 'node',
      testPathIgnorePatterns: ['/node_modules/', '<rootDir>/fixtures/'],
      transform: typescriptTransform,
    },
  ],
};

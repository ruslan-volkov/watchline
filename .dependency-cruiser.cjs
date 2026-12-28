const modules = (names) => `(^(node_modules/)?|/node_modules/)(${names.join('|')})(/|$)`;

const reactNative = ['react-native', 'react-native-[^/]+', '@react-native[^/]*/[^/]+'];
const expo = ['expo', 'expo-[^/]+', '@expo/[^/]+'];
const analytics = ['posthog-react-native', 'posthog-js'];
const denoOnlySpecifiers = '^(npm|jsr|https?):';
const fakes = '^(apps|packages|supabase/functions)/.*/(fake[A-Z][^/]*|[^/]+Fakes)[.]tsx?$';

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'no-app-imports-another-app',
      comment: 'The apps share code through the packages only, never with each other (ADR 0006).',
      severity: 'error',
      from: { path: '^apps/([^/]+)/' },
      to: { path: '^apps/', pathNot: '^apps/$1/' },
    },
    {
      name: 'apps-import-only-the-shared-packages',
      comment:
        'An app builds on client, domain, tokens, i18n and the named backend files, and no other workspace (ADR 0006).',
      severity: 'error',
      from: { path: '^apps/' },
      to: { path: '^packages/', pathNot: '^packages/(client|domain|tokens|i18n|functions)/' },
    },
    {
      name: 'web-imports-no-mobile-platform',
      comment:
        'The web app is not React Native (ADR 0005): no React Native, Expo or phone analytics.',
      severity: 'error',
      from: { path: '^apps/web/' },
      to: { path: modules([...reactNative, ...expo, 'posthog-react-native']) },
    },
    {
      name: 'no-package-imports-an-app',
      comment: 'A package is shared by every app, so it never reaches into one (ADR 0006).',
      severity: 'error',
      from: { path: '^packages/' },
      to: { path: '^apps/' },
    },
    {
      name: 'domain-imports-no-workspace',
      comment: 'domain sits at the bottom: it imports no other workspace (ADR 0006).',
      severity: 'error',
      from: { path: '^packages/domain/' },
      to: { path: '^(apps|packages|supabase)/', pathNot: '^packages/domain/' },
    },
    {
      name: 'domain-imports-no-platform',
      comment:
        'domain is pure TypeScript: no React, React Native, Expo, Supabase or TanStack module (ADR 0006).',
      severity: 'error',
      from: { path: '^packages/domain/' },
      to: {
        path: modules([
          'react',
          'react-dom',
          ...reactNative,
          ...expo,
          '@supabase/[^/]+',
          '@tanstack/[^/]+',
          ...analytics,
        ]),
      },
    },
    {
      name: 'client-imports-only-domain',
      comment:
        'client imports domain, the @watchline/functions/sync-media files it shares with the Edge Function and, in tests, the shared fake fetch: no other workspace (ADR 0006).',
      severity: 'error',
      from: { path: '^packages/client/' },
      to: {
        path: '^(apps|packages|supabase)/',
        pathNot:
          '^packages/((client|domain)/|functions/src/(sync-media/(catalogue|freshness|fixtures)|_shared/fakeFetch)[.]ts$)',
      },
    },
    {
      name: 'client-imports-only-its-dependencies',
      comment: 'client imports an npm module only when its own package.json declares it.',
      severity: 'error',
      from: { path: '^packages/client/' },
      to: { dependencyTypes: ['npm-no-pkg', 'npm-unknown'] },
    },
    {
      name: 'client-imports-no-platform',
      comment:
        'client runs on mobile and web: no React Native, Expo or analytics module (ADR 0006).',
      severity: 'error',
      from: { path: '^packages/client/' },
      to: { path: modules([...reactNative, ...expo, ...analytics]) },
    },
    {
      name: 'domain-and-client-import-no-node-builtin',
      comment: 'domain and client run on mobile and web, where Node built-ins do not exist.',
      severity: 'error',
      from: { path: '^packages/(domain|client)/' },
      to: { dependencyTypes: ['core'] },
    },
    {
      name: 'packages-are-imported-by-name',
      comment: 'A workspace imports another package by its name, never by a relative path (#115).',
      severity: 'error',
      from: { path: '^((apps|packages)/[^/]+)/' },
      to: { path: '^packages/', pathNot: '^$1/', dependencyTypes: ['local'] },
    },
    {
      name: 'packages-are-imported-through-their-entry',
      comment: 'A workspace imports another package only through the entry its exports resolve to.',
      severity: 'error',
      from: { path: '^((apps|packages)/[^/]+)/' },
      to: {
        path: '^packages/[^/]+/',
        pathNot: '^($1/|packages/[^/]+/src/index[.]ts$|packages/functions/src/)',
      },
    },
    {
      name: 'backend-files-are-imported-by-name',
      comment:
        "An app or a package imports a backend file as '@watchline/functions/<path under supabase/functions, without .ts>', never by a relative path. The exports of packages/functions/package.json list the files it may import (ADR 0009).",
      severity: 'error',
      from: { path: '^(apps|packages)/', pathNot: '^packages/functions/' },
      to: { path: '^supabase/functions/' },
    },
    {
      name: 'functions-only-forwards-its-namesakes',
      comment:
        'A file in packages/functions/src only forwards the file at the same path in supabase/functions, so its name tells which one it is (ADR 0009).',
      severity: 'error',
      from: { path: '^packages/functions/src/(.+)$' },
      to: { pathNot: '^supabase/functions/$1$' },
    },
    {
      name: 'only-tests-import-fakes',
      comment:
        'A fake (fakeX.ts, xFakes.ts) stands in for a real service in tests: production code never imports it.',
      severity: 'error',
      from: { path: '^(apps|packages|supabase/functions)/', pathNot: `[.]test[.]tsx?$|${fakes}` },
      to: { path: fakes },
    },
    {
      name: 'only-client-imports-sync-media',
      comment:
        'The sync-media files shared with the Edge Function are reached through client only (ADR 0006).',
      severity: 'error',
      from: { path: '^apps/' },
      to: { path: '^(supabase/functions|packages/functions/src)/sync-media/' },
    },
    {
      name: 'edge-functions-import-no-package',
      comment:
        'Edge Functions keep their own copies instead of importing a workspace package (ADR 0009).',
      severity: 'error',
      from: { path: '^supabase/functions/' },
      to: { path: '^packages/' },
    },
    {
      name: 'tokens-imports-nothing',
      comment: 'tokens are values only, read by every app: they import nothing (ADR 0006).',
      severity: 'error',
      from: { path: '^packages/tokens/' },
      to: { pathNot: '^packages/tokens/' },
    },
    {
      name: 'i18n-imports-nothing',
      comment:
        'i18n holds the shared messages, read by every app: it imports nothing (ADR 0006). Its tests render them through i18next.',
      severity: 'error',
      from: { path: '^packages/i18n/', pathNot: '[.]test[.]ts$' },
      to: { pathNot: '^packages/i18n/' },
    },
    {
      name: 'not-to-unresolvable',
      comment: 'An import that does not resolve slips past every path rule above.',
      severity: 'error',
      from: {},
      to: { couldNotResolve: true, pathNot: denoOnlySpecifiers },
    },
    {
      name: 'no-circular',
      comment: 'A cycle ties modules together so neither can change or move alone.',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: '^apps/[^/]+/(ios|android|\\.expo|dist)/' },
    tsConfig: { fileName: 'apps/mobile/tsconfig.json' },
    tsPreCompilationDeps: true,
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
    },
  },
};

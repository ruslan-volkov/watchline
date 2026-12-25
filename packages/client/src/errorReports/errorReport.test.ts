import { cleanException, type ErrorReportContext } from '@watchline/client';
import { errorReport } from './errorReport';

const USER_ID = '3f1a7c9e-2b4d-4a6f-8c1e-9d0b7a5f3c21';
const ANONYMOUS_ID = 'a9b8c7d6-0000-4000-8000-000000000001';

function context(overrides: Partial<ErrorReportContext> = {}): ErrorReportContext {
  return {
    release: '1.4.0',
    appEnv: 'production',
    route: '/media/[id]',
    references: { tmdb_id: 550 },
    identity: { kind: 'user', userId: USER_ID, sharesUsage: true },
    anonymousId: ANONYMOUS_ID,
    breadcrumbs: [],
    ...overrides,
  };
}

const GUEST_ID = '7c2e9b14-5d3a-4f8e-9a61-2b0c4d8e6f17';

const REPORT_KEYS = [
  'distinct_id',
  '$process_person_profile',
  '$exception_list',
  'stack',
  'release',
  'app_env',
  'route',
  'tmdb_id',
  'is_guest',
  'breadcrumbs',
  'console',
];

function failure(message: string, name = 'TypeError'): Error {
  const error = new Error(message);
  error.name = name;
  error.stack = `${name}: ${message}\n    at loadMedia (app:///index.bundle:12:34)`;
  return error;
}

describe('errorReport', () => {
  it('carries the error type, message, stack, release, app_env, route template and ids of a User who shares usage statistics', () => {
    expect(errorReport(failure('Network request failed'), context())).toEqual({
      distinct_id: USER_ID,
      $exception_list: [
        {
          type: 'TypeError',
          value: 'Network request failed',
          mechanism: { handled: true, synthetic: false },
        },
      ],
      stack: 'TypeError: Network request failed\n    at loadMedia (app:///index.bundle:12:34)',
      release: '1.4.0',
      app_env: 'production',
      route: '/media/[id]',
      tmdb_id: 550,
      breadcrumbs: [],
      console: [],
    });
  });

  interface Case {
    rule: string;
    error?: unknown;
    context?: Partial<ErrorReportContext>;
    includes: Record<string, unknown>;
    excludes?: string[];
  }

  const httpFailure = Object.assign(
    failure('Edge Function returned a non-2xx status code', 'FunctionsHttpError'),
    {
      body: '{"title":"Mon film secret"}',
      headers: { authorization: 'Bearer eyJhbGciOiJIUzI1NiJ9.secret' },
      url: 'https://example.supabase.co/functions/v1/catalogue?query=dune',
      request: { body: 'query=dune' },
      response: { body: 'private answer' },
    },
  );

  const cases: Case[] = [
    {
      rule: 'masks an email-shaped string in the message and the stack',
      error: failure('No account for jane.doe+tv@example.co.uk', 'AuthApiError'),
      includes: {
        $exception_list: [expect.objectContaining({ value: 'No account for <email>' })],
        stack: expect.stringContaining('AuthApiError: No account for <email>\n'),
      },
      excludes: ['jane.doe', 'example.co.uk'],
    },
    {
      rule: 'masks a double-quoted value in the message',
      error: failure('Invalid title "Le Bureau des légendes"'),
      includes: {
        $exception_list: [expect.objectContaining({ value: 'Invalid title "<redacted>"' })],
      },
      excludes: ['Bureau'],
    },
    {
      rule: 'masks single-quoted, backticked and « guillemet » values but keeps an apostrophe',
      error: failure("l'entrée 'Dune' n'existe pas: `Arrakis` « Paul »"),
      includes: {
        $exception_list: [
          expect.objectContaining({
            value: "l'entrée '<redacted>' n'existe pas: `<redacted>` « <redacted> »",
          }),
        ],
      },
      excludes: ['Dune', 'Arrakis', 'Paul'],
    },
    {
      rule: 'masks “curly” and ‘curly’ quoted values but keeps a curly apostrophe',
      error: failure('l’entrée ‘Dune’ n’existe pas: “Arrakis”'),
      includes: {
        $exception_list: [
          expect.objectContaining({ value: 'l’entrée ‘<redacted>’ n’existe pas: “<redacted>”' }),
        ],
      },
      excludes: ['Dune', 'Arrakis'],
    },
    {
      rule: 'drops the query string and fragment of an address in the message and the stack',
      error: Object.assign(failure('Failed to load https://watchline.app/search?q=dune#top'), {
        stack:
          'TypeError: Failed to load https://watchline.app/search?q=dune#top\n' +
          '    at loadMedia (https://watchline.app/assets/index-abc.js?token=secret:12:34)\n' +
          '    at https://watchline.app/assets/index-abc.js?v=1#frag:5:6',
      }),
      includes: {
        $exception_list: [
          expect.objectContaining({ value: 'Failed to load https://watchline.app/search' }),
        ],
        stack:
          'TypeError: Failed to load https://watchline.app/search\n' +
          '    at loadMedia (https://watchline.app/assets/index-abc.js:12:34)\n' +
          '    at https://watchline.app/assets/index-abc.js:5:6',
      },
      excludes: ['dune', 'token', 'secret', 'v=1', 'frag'],
    },
    {
      rule: 'sends no body, query string or header the error carries',
      error: httpFailure,
      includes: { $exception_list: [expect.objectContaining({ type: 'FunctionsHttpError' })] },
      excludes: ['Mon film', 'Bearer', 'authorization', 'query=dune', 'private answer'],
    },
    {
      rule: 'sends no console output',
      includes: { console: [] },
    },
    {
      rule: 'keeps a route template',
      context: { route: '/(tabs)/media/[id]' },
      includes: { route: '/(tabs)/media/[id]' },
    },
    {
      rule: 'drops a route with a query string',
      context: { route: '/search?q=dune' },
      includes: { route: null },
      excludes: ['dune'],
    },
    {
      rule: 'drops a route with a real id in it',
      context: { route: '/media/550' },
      includes: { route: null },
    },
    {
      rule: 'drops a route with an email in it',
      context: { route: '/friend/jane@example.com' },
      includes: { route: null },
      excludes: ['jane'],
    },
    {
      rule: 'keeps only id references',
      context: {
        references: {
          tmdb_id: 550,
          query: 'dune',
          title_id: 'Dune',
          username: 'jane',
        } as unknown as Record<string, number>,
      },
      includes: { tmdb_id: 550 },
      excludes: ['dune', 'Dune', 'jane', 'query', 'title_id', 'username'],
    },
    {
      rule: 'keeps no person id among the references when usage statistics are off',
      context: {
        identity: { kind: 'user', userId: USER_ID, sharesUsage: false },
        references: {
          distinct_id: USER_ID,
          user_id: USER_ID,
          friend_id: GUEST_ID,
          tmdb_id: 550,
        } as unknown as Record<string, number>,
      },
      includes: { distinct_id: ANONYMOUS_ID, tmdb_id: 550 },
      excludes: [USER_ID, GUEST_ID, 'user_id', 'friend_id'],
    },
    {
      rule: 'names a User who shares usage statistics by user id only, with no Username or email',
      context: {
        identity: {
          kind: 'user',
          userId: USER_ID,
          sharesUsage: true,
          username: 'jane',
          email: 'jane@example.com',
        } as ErrorReportContext['identity'],
      },
      includes: { distinct_id: USER_ID },
      excludes: ['jane', 'is_guest', '$process_person_profile'],
    },
    {
      rule: 'sends no user id for a User who turned off usage statistics',
      context: { identity: { kind: 'user', userId: USER_ID, sharesUsage: false } },
      includes: { distinct_id: ANONYMOUS_ID, $process_person_profile: false },
      excludes: [USER_ID],
    },
    {
      rule: 'names a Guest by their id and marks them is_guest',
      context: { identity: { kind: 'guest', guestId: GUEST_ID, sharesUsage: true } },
      includes: { distinct_id: GUEST_ID, is_guest: true },
    },
    {
      rule: 'sends no id for a Guest who turned off usage statistics, but still marks them is_guest',
      context: { identity: { kind: 'guest', guestId: GUEST_ID, sharesUsage: false } },
      includes: { distinct_id: ANONYMOUS_ID, $process_person_profile: false, is_guest: true },
      excludes: [GUEST_ID],
    },
    {
      rule: 'sends a signed-out visitor anonymously',
      context: { identity: { kind: 'signed_out' } },
      includes: { distinct_id: ANONYMOUS_ID, $process_person_profile: false },
      excludes: [USER_ID],
    },
  ];

  it.each(cases)(
    '$rule',
    ({
      error = failure('Network request failed'),
      context: overrides,
      includes,
      excludes = [],
    }) => {
      const report = errorReport(error, context(overrides));
      expect(report).toMatchObject(includes);
      expect(REPORT_KEYS).toEqual(expect.arrayContaining(Object.keys(report)));
      const sent = JSON.stringify(report);
      for (const text of excludes) expect(sent).not.toContain(text);
    },
  );

  it('keeps only navigation route templates and our own track event names as breadcrumbs', () => {
    const report = errorReport(
      failure('Network request failed'),
      context({
        breadcrumbs: [
          { kind: 'navigation', route: '/(tabs)/library' },
          { kind: 'navigation', route: '/media/550' },
          { kind: 'navigation', route: '/search?q=dune' },
          { kind: 'track', event: 'media_opened', props: { tmdb_id: 550, query: 'dune' } },
          { kind: 'track', event: 'typed jane@example.com' },
          { kind: 'track', event: '$pageview' },
          { kind: 'console', message: 'jane@example.com signed in' },
          {
            kind: 'http',
            url: 'https://example.supabase.co/rest/v1/watch_entries?select=*',
            body: 'secret',
          },
          { kind: 'navigation', route: '/media/[id]', params: { id: '550' } },
          'search',
          null,
        ],
      }),
    );
    expect(report.breadcrumbs).toEqual([
      { kind: 'navigation', route: '/(tabs)/library' },
      { kind: 'track', event: 'media_opened' },
      { kind: 'navigation', route: '/media/[id]' },
    ]);
  });
});

function sdkException(): Record<string, unknown> {
  return {
    token: 'phc_project',
    distinct_id: USER_ID,
    $device_id: 'device-1',
    $user_id: USER_ID,
    $session_id: 'session-1',
    $window_id: 'window-1',
    $ip: '203.0.113.7',
    $current_url: 'https://watchline.app/search?q=dune',
    $pathname: '/search',
    $host: 'watchline.app',
    $referrer: 'https://mail.example.com/?to=jane@example.com',
    $browser: 'Firefox',
    $os: 'Mac OS X',
    $screen_height: 900,
    $lib: 'web',
    $lib_version: '1.300.0',
    $exception_level: 'error',
    $exception_personURL: 'https://eu.posthog.com/person/jane',
    $exception_message: 'No account for jane@example.com',
    $exception_list: [
      {
        type: 'AuthApiError',
        value: 'No account for jane@example.com',
        module: 'auth',
        mechanism: {
          handled: false,
          synthetic: false,
          type: 'onunhandledrejection',
          data: { body: 'x' },
        },
        stacktrace: {
          type: 'raw',
          frames: [
            {
              platform: 'web:javascript',
              filename: 'https://watchline.app/assets/index-abc.js?v=1#top',
              abs_path: 'https://watchline.app/assets/index-abc.js?token=secret',
              function: 'signIn',
              module: 'auth',
              lineno: 12,
              colno: 34,
              in_app: true,
              chunk_id: 'chunk-1',
              pre_context: ['const email = "jane@example.com";'],
              context_line: 'throw error;',
              post_context: ['}'],
              vars: { email: 'jane@example.com' },
            },
          ],
        },
      },
    ],
    app_env: 'staging',
    release: 'stale',
    username: 'jane',
    email: 'jane@example.com',
    tmdb_id: 999,
    console: ['jane@example.com typed'],
    breadcrumbs: [{ kind: 'console', message: 'secret' }],
    $set: { email: 'jane@example.com' },
  };
}

describe('cleanException', () => {
  it('filters an SDK-built $exception down to the allowlist', () => {
    expect(
      cleanException(
        sdkException(),
        context({ breadcrumbs: [{ kind: 'track', event: 'signed_in' }] }),
      ),
    ).toEqual({
      token: 'phc_project',
      distinct_id: USER_ID,
      $lib: 'web',
      $lib_version: '1.300.0',
      $exception_level: 'error',
      $exception_list: [
        {
          type: 'AuthApiError',
          value: 'No account for <email>',
          module: 'auth',
          mechanism: { handled: false, synthetic: false, type: 'onunhandledrejection' },
          stacktrace: {
            type: 'raw',
            frames: [
              {
                platform: 'web:javascript',
                filename: 'https://watchline.app/assets/index-abc.js',
                abs_path: 'https://watchline.app/assets/index-abc.js',
                function: 'signIn',
                module: 'auth',
                lineno: 12,
                colno: 34,
                in_app: true,
                chunk_id: 'chunk-1',
              },
            ],
          },
        },
      ],
      release: '1.4.0',
      app_env: 'production',
      route: '/media/[id]',
      tmdb_id: 550,
      breadcrumbs: [{ kind: 'track', event: 'signed_in' }],
      console: [],
    });
  });

  it('drops the IP and every key outside the allowlist', () => {
    const cleaned = cleanException(sdkException(), context());
    expect(cleaned).not.toHaveProperty('$ip');
    expect(Object.keys(cleaned).sort()).toEqual(
      [
        'token',
        'distinct_id',
        '$lib',
        '$lib_version',
        '$exception_level',
        '$exception_list',
        'release',
        'app_env',
        'route',
        'tmdb_id',
        'breadcrumbs',
        'console',
      ].sort(),
    );
  });

  it('replaces the user id the SDK attached when the User turned off usage statistics', () => {
    const cleaned = cleanException(
      sdkException(),
      context({ identity: { kind: 'user', userId: USER_ID, sharesUsage: false } }),
    );
    expect(cleaned).toMatchObject({ distinct_id: ANONYMOUS_ID, $process_person_profile: false });
    expect(JSON.stringify(cleaned)).not.toContain(USER_ID);
  });

  it('keeps the Auth fingerprint an app set on a handled Error Report', () => {
    const cleaned = cleanException(
      { ...sdkException(), $exception_fingerprint: 'auth:over_email_send_rate_limit' },
      context(),
    );
    expect(cleaned).toMatchObject({ $exception_fingerprint: 'auth:over_email_send_rate_limit' });
  });

  it('leaves a report the module built unchanged', () => {
    const built = errorReport(
      failure('No account for jane@example.com'),
      context({ breadcrumbs: [{ kind: 'navigation', route: '/search' }] }),
    );
    expect(
      cleanException(
        { ...built },
        context({ breadcrumbs: [{ kind: 'navigation', route: '/search' }] }),
      ),
    ).toEqual(built);
  });
});

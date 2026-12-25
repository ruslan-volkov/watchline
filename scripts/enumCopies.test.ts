import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { Constants } from '../packages/domain/src/db';
import { enumCopyProblems } from './enumCopies';

const repo = path.join(__dirname, '..');

const KEPT_COPIES = [
  { path: 'packages/i18n/src/language.ts', name: 'LANGUAGES', enumName: 'app_language' },
  { path: 'packages/tokens/src/index.ts', name: 'Density', enumName: 'density_pref' },
  { path: 'packages/tokens/src/index.ts', name: 'StatusKey', enumName: 'watch_status' },
  { path: 'supabase/functions/_shared/log.ts', name: 'MediaType', enumName: 'media_type' },
  {
    path: 'supabase/functions/_shared/notify.ts',
    name: 'NotificationKind',
    enumName: 'notification_kind',
  },
  { path: 'supabase/functions/_shared/notify.ts', name: 'Language', enumName: 'app_language' },
  {
    path: 'supabase/functions/daily-digest/digest.ts',
    name: 'TimelineItemKind',
    enumName: 'timeline_item_kind',
  },
  { path: 'supabase/functions/sync-media/catalogue.ts', name: 'MediaType', enumName: 'media_type' },
  { path: 'supabase/functions/sync-media/catalogue.ts', name: 'Run', enumName: 'media_run' },
  {
    path: 'supabase/functions/sync-media/catalogue.ts',
    name: 'Language',
    enumName: 'app_language',
  },
];

const CHANCE_MATCHES: typeof KEPT_COPIES = [];

const isShippedSource = (file: string) =>
  /\.tsx?$/.test(file) &&
  !/\.test\.tsx?$/.test(file) &&
  file !== 'packages/domain/src/db.ts' &&
  existsSync(path.join(repo, file));

const shippedSources = () =>
  execFileSync('git', ['ls-files', '-z', 'apps', 'packages', 'supabase/functions'], {
    cwd: repo,
    encoding: 'utf8',
  })
    .split('\0')
    .filter(isShippedSource)
    .map((file) => ({ path: file, content: readFileSync(path.join(repo, file), 'utf8') }));

describe('the copies of the database enums', () => {
  it('are only the listed ones, and equal the enums in packages/domain/src/db.ts', () => {
    expect(
      enumCopyProblems({
        files: shippedSources(),
        enums: Constants.public.Enums,
        kept: KEPT_COPIES,
        chanceMatches: CHANCE_MATCHES,
      }),
    ).toEqual([]);
  });
});

describe('enumCopyProblems', () => {
  const problemsIn = (content: string, listed: { kept?: string; chance?: string } = {}) => {
    const file = 'apps/web/src/a.tsx';
    const entry = (name?: string) => (name ? [{ path: file, name, enumName: 'media_type' }] : []);
    return enumCopyProblems({
      files: [{ path: file, content }],
      enums: { media_type: ['movie', 'tv'] },
      kept: entry(listed.kept),
      chanceMatches: entry(listed.chance),
    });
  };

  it.each([
    "const TYPES: MediaType[] = ['tv', 'movie'];",
    "type MediaType = 'movie' | 'tv' | null;",
    "type Filter = 'all' | 'movie' | 'tv';",
    "const Reply = v.object({ mediaType: v.picklist(['movie', 'tv']) });",
  ])('reports %s', (content) => {
    expect(problemsIn(content)).toEqual([
      expect.stringMatching(
        /^apps\/web\/src\/a\.tsx:1: spells out media_type .* Use Constants\.public\.Enums\.media_type/,
      ),
    ]);
  });

  it.each([
    "const SOME: MediaType[] = ['movie'];",
    "const LABELS: Record<MediaType, string> = { movie: 'Film', tv: 'Série' };",
    'const TYPES = Constants.public.Enums.media_type;',
  ])('leaves %s alone', (content) => {
    expect(problemsIn(content)).toEqual([]);
  });

  it('leaves a listed chance match alone', () => {
    expect(problemsIn("const SHELVES = ['movie', 'tv'];", { chance: 'SHELVES' })).toEqual([]);
  });

  it('names the values a kept copy lacks and the ones it should not have', () => {
    expect(problemsIn("type Kind = 'movie' | 'short';", { kept: 'Kind' })).toEqual([
      "apps/web/src/a.tsx:1: Kind differs from media_type in packages/domain/src/db.ts: add 'tv' and remove 'short'.",
    ]);
  });

  it('reports a kept copy that is gone', () => {
    expect(problemsIn('', { kept: 'Kind' })).toEqual([
      'apps/web/src/a.tsx: found no copy of media_type named Kind. Correct its KEPT_COPIES entry.',
    ]);
  });
});

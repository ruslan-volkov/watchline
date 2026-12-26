import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import {
  isEmailShaped,
  isLongEnoughPassword,
  isLongEnoughUsername,
  MAX_FEEDBACK_MESSAGE_LENGTH,
  MAX_USERNAME_LENGTH,
} from '@watchline/domain';
import { MESSAGE_MAX_LENGTH } from '../supabase/functions/recommend-media/rules';
import { columnLength } from './databaseLimits';

const repo = path.join(__dirname, '..');
const read = (file: string) => readFileSync(path.join(repo, file), 'utf8');

const migrations = readdirSync(path.join(repo, 'supabase/migrations'))
  .filter((name) => name.endsWith('.sql'))
  .sort()
  .map((name) => `supabase/migrations/${name}`)
  .map((file) => ({ path: file, sql: read(file) }));

const username = columnLength(migrations, 'public.profiles', 'username');
const recommendation = columnLength(migrations, 'public.recommendations', 'message');
const feedback = columnLength(migrations, 'private.feedback', 'message');
const email = columnLength(migrations, 'private.feedback', 'email');
const minimumPassword = Number(
  /^minimum_password_length = (\d+)$/m.exec(read('supabase/config.toml'))?.[1],
);

const lengths = Array.from({ length: 1000 }, (_, length) => length);
const shortest = (accepts: (text: string) => boolean) =>
  lengths.find((length) => accepts('a'.repeat(length)));
const DOMAIN = '@b.co';
const longestEmail = lengths.findLast((length) =>
  isEmailShaped('a'.repeat(Math.max(0, length - DOMAIN.length)) + DOMAIN),
);

const LIMITS = [
  {
    code: 'packages/domain/src/auth/username.ts: MIN_USERNAME_LENGTH',
    value: shortest(isLongEnoughUsername),
    database: username.min,
    source: username.path,
  },
  {
    code: 'packages/domain/src/auth/username.ts: MAX_USERNAME_LENGTH',
    value: MAX_USERNAME_LENGTH,
    database: username.max,
    source: username.path,
  },
  {
    code: 'packages/domain/src/auth/password.ts: MIN_PASSWORD_LENGTH',
    value: shortest(isLongEnoughPassword),
    database: minimumPassword,
    source: 'supabase/config.toml',
  },
  {
    code: 'supabase/functions/recommend-media/rules.ts: MESSAGE_MAX_LENGTH',
    value: MESSAGE_MAX_LENGTH,
    database: recommendation.max,
    source: recommendation.path,
  },
  {
    code: 'packages/domain/src/feedback/feedback.ts: MAX_FEEDBACK_MESSAGE_LENGTH',
    value: MAX_FEEDBACK_MESSAGE_LENGTH,
    database: feedback.max,
    source: feedback.path,
  },
  {
    code: 'packages/domain/src/feedback/feedback.ts: MAX_EMAIL_LENGTH',
    value: longestEmail,
    database: email.max,
    source: email.path,
  },
];

describe('the limits held in code and in the database', () => {
  it('are equal', () => {
    const problems = LIMITS.filter(({ value, database }) => value !== database).map(
      ({ code, value, database, source }) =>
        `${code} is ${value}, but ${source} says ${database}. Set it to ${database}.`,
    );
    expect(problems).toEqual([]);
  });
});

describe('columnLength', () => {
  const lengthAfter = (...sql: string[]) =>
    columnLength(
      sql.map((text, index) => ({ path: `${index + 1}.sql`, sql: text })),
      'public.notes',
      'body',
    );
  const created =
    'create table public.notes (title text check (char_length(title) <= 9), body text check (char_length(body) <= 140));';

  it('reads the check a table is created with, whichever column comes first', () => {
    expect(lengthAfter(created)).toEqual({ min: 0, max: 140, path: '1.sql' });
  });

  it('takes the latest definition', () => {
    expect(
      lengthAfter(
        created,
        `alter table notes drop constraint notes_body_check,
           add constraint notes_body_length check (char_length(body) between 2 and 200);`,
      ),
    ).toEqual({ min: 2, max: 200, path: '2.sql' });
  });

  it('ignores comments and other tables', () => {
    expect(
      lengthAfter(
        created,
        '-- alter table notes add check (char_length(body) <= 1);\nalter table public.other add check (char_length(body) <= 2);',
      ).max,
    ).toBe(140);
  });

  it('refuses to guess when the check is gone or reads differently', () => {
    expect(() =>
      lengthAfter(created, 'alter table notes drop constraint notes_body_check;'),
    ).toThrow('Expected one length check on public.notes.body');
    expect(() =>
      lengthAfter('create table notes (body text check (char_length(body) < 9));'),
    ).toThrow("in a form scripts/databaseLimits.ts can't read");
  });
});

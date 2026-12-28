import { copiedCode, newCopies, withoutGoneCopies } from './copies';

const reply = (name: string, parameter: string) => `
export function ${name}(${parameter}: unknown, status = 200): Response {
  return new Response(JSON.stringify(${parameter}), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
`;
const file = (path: string, content: string) => ({ path, content });
const notOnMaster = () => null;

const digest = file('supabase/functions/daily-digest/index.ts', reply('json', 'obj'));
const erase = file('supabase/functions/erase-analytics/handler.ts', reply('json', 'body'));
const shared = file('supabase/functions/_shared/http.ts', reply('json', 'body'));

const namesOf = (files: { path: string; content: string }[]) =>
  copiedCode(files).map(({ holders }) => holders.map(({ name, path }) => `${name} ${path}`));

describe('the copy check', () => {
  it('finds a copy whose name, parameter names and types differ', () => {
    const renamed = file('apps/web/src/reply.ts', reply('answer', 'payload'));

    expect(namesOf([digest, erase, renamed])).toEqual([
      [`json ${digest.path}`, `json ${erase.path}`, `answer ${renamed.path}`],
    ]);
  });

  it('tells apart functions that read another field, take another default or call another name', () => {
    const body = (field: string, fallback: number, call: string) =>
      `const read = (row, limit = ${fallback}) => { const all = ${call}(row.${field}); return all.filter((one) => one.size > limit).map((one) => one.id); };`;

    expect(
      namesOf([
        file('a.ts', body('rows', 1, 'parse')),
        file('b.ts', body('items', 1, 'parse')),
        file('c.ts', body('rows', 2, 'parse')),
        file('d.ts', body('rows', 1, 'decode')),
      ]),
    ).toEqual([]);
  });

  it('leaves alone a function too short to be worth sharing, and two alike in one file', () => {
    const short = 'export const pad = (n: number) => String(n).padStart(2, "0");';

    expect(namesOf([file('a.ts', short), file('b.ts', short)])).toEqual([]);
    expect(namesOf([file('a.ts', reply('json', 'a') + reply('other', 'b'))])).toEqual([]);
  });

  it('names the function already on master as the original', () => {
    const onMaster = (path: string) => (path === erase.path ? erase.content : null);

    expect(newCopies(copiedCode([digest, erase]), [], onMaster)).toEqual([
      {
        kind: 'function',
        size: 1,
        original: expect.objectContaining({ path: erase.path, line: 2, name: 'json' }),
        copies: [expect.objectContaining({ path: digest.path, line: 2, name: 'json' })],
      },
    ]);
  });

  it('names the one others can import when the copies are all new', () => {
    const [{ original }] = newCopies(copiedCode([digest, erase, shared]), [], notOnMaster);

    expect(original.path).toBe(shared.path);
  });

  it('allows the files in the baseline, and no third one', () => {
    const allowed = [{ name: 'json', files: [digest.path, erase.path], reason: 'ADR' }];

    expect(newCopies(copiedCode([digest, erase]), allowed, notOnMaster)).toEqual([]);
    expect(newCopies(copiedCode([digest, erase, shared]), allowed, notOnMaster)).toEqual([
      expect.objectContaining({ copies: [expect.objectContaining({ path: shared.path })] }),
    ]);
  });

  it('drops from the baseline a copy that is gone, so it cannot come back', () => {
    const allowed = [
      { name: 'json', files: [digest.path, erase.path, shared.path], reason: 'ADR' },
    ];

    expect(withoutGoneCopies(copiedCode([digest, erase]), allowed)).toEqual([
      { name: 'json', files: [digest.path, erase.path], reason: 'ADR' },
    ]);
    expect(withoutGoneCopies(copiedCode([digest]), allowed)).toEqual([]);
  });
});

const journey = (label: string, page: string, last = 'leave') => `
test('${label}', async ({ ${page} }) => {
  const user = await seedUser('${label}');
  await ${page}.goto('/sign-in');
  await ${page}.getByLabel('Email').fill(user.email);
  await ${page}.getByLabel('Password').fill(user.password);
  await ${page}.getByRole('button', { name: 'Sign in' }).click();
  await ${page}.getByRole('button', { name: 'Menu' }).${last}();
});
`;
const about = file('about.e2e.ts', journey('about', 'page'));
const privacy = file('privacy.e2e.ts', journey('privacy', 'tab', 'click'));

const added = (files: { path: string; content: string }[]) =>
  newCopies(copiedCode(files), [], notOnMaster).map(({ kind, size, copies, original }) => ({
    kind,
    size,
    original: `${original.path}:${original.line}`,
    copies: copies.map(({ path, line }) => `${path}:${line}`),
  }));

describe('copied statements', () => {
  it('names the longest run once, whatever the local names, inside a test', () => {
    expect(added([about, privacy])).toEqual([
      { kind: 'steps', size: 4, original: 'about.e2e.ts:4', copies: ['privacy.e2e.ts:4'] },
    ]);
  });

  it('names each place once when a third file repeats only part of a run', () => {
    const longer = file('longer.e2e.ts', journey('longer', 'page'));

    expect(added([about, longer, privacy])).toEqual([
      { kind: 'steps', size: 4, original: 'about.e2e.ts:4', copies: ['privacy.e2e.ts:4'] },
      { kind: 'steps', size: 5, original: 'about.e2e.ts:4', copies: ['longer.e2e.ts:4'] },
    ]);
  });

  it('leaves alone lines that only call hooks, and three statements', () => {
    const screen = (name: string) => `
export function ${name}() {
  const { colors } = useTheme();
  const { spacing, density } = useDensity();
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const userId = useSession()?.userId;
  return ${name}View(colors, spacing, density, t, email, setEmail, userId);
}
`;
    const three = (name: string) => `
export function ${name}(page) {
  await page.getByLabel('Email').fill(user.email, { timeout: 100, force: true });
  await page.getByLabel('Password').fill(user.password, { timeout: 100, force: true });
  await page.getByRole('button', { name: 'Sign in' }).click();
  ${name}Done();
}
`;

    expect(added([file('a.tsx', screen('A')), file('b.tsx', screen('B'))])).toEqual([]);
    expect(added([file('a.ts', three('a')), file('b.ts', three('b'))])).toEqual([]);
  });

  it('tells apart runs that use their local names in another order', () => {
    const swap = (first: string, second: string) => `
it('${first}', () => {
  const one = read('one', { from: 0, to: 10 });
  const two = read('two', { from: 0, to: 10 });
  send(${first}, { retry: true, signal: AbortSignal.timeout(100) });
  send(${second}, { retry: true, signal: AbortSignal.timeout(100) });
});
`;

    expect(added([file('a.ts', swap('one', 'two')), file('b.ts', swap('two', 'one'))])).toEqual([]);
  });

  it('says nothing more about the statements of a copied function', () => {
    const twice = `
export async function signIn(page, user) {
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(user.email);
  await page.getByLabel('Password').fill(user.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}
`;

    expect(added([file('a.ts', twice), file('b.ts', twice)])).toEqual([
      expect.objectContaining({ kind: 'function' }),
    ]);
  });

  it('names the file that held the statements on master as the original', () => {
    const onMaster = (path: string) => (path === privacy.path ? privacy.content : null);
    const [{ original }] = newCopies(copiedCode([about, privacy]), [], onMaster);

    expect(original.path).toBe(privacy.path);
  });

  it('is allowed by the first line of the statements, and dropped once they are shared', () => {
    const allowed = [
      { name: "await page.goto('/sign-in');", files: [about.path, privacy.path], reason: 'old' },
    ];

    expect(newCopies(copiedCode([about, privacy]), allowed, notOnMaster)).toEqual([]);
    expect(withoutGoneCopies(copiedCode([about]), allowed)).toEqual([]);
  });
});

describe('copied regular expressions', () => {
  const cut = (name: string, pattern: string) =>
    `const ${name} = (a) => a.replace(${pattern}, '');`;

  it('finds one of 10 characters or more in two files, not a shorter one', () => {
    const found = (pattern: string) =>
      added([file('a.ts', cut('one', pattern)), file('b.ts', `const other = ${pattern};`)]);

    expect(found('/[?#].*$/s')).toEqual([
      { kind: 'pattern', size: 1, original: 'a.ts:1', copies: ['b.ts:1'] },
    ]);
    expect(found('/[?#].*$/')).toEqual([]);
  });
});

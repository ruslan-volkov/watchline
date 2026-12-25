import { copiedFunctions, newCopies, withoutGoneCopies } from './functionCopies';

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
  copiedFunctions(files).map(({ holders }) => holders.map(({ name, path }) => `${name} ${path}`));

describe('the copied function check', () => {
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

    expect(newCopies(copiedFunctions([digest, erase]), [], onMaster)).toEqual([
      {
        original: { path: erase.path, line: 2, name: 'json' },
        copies: [{ path: digest.path, line: 2, name: 'json' }],
      },
    ]);
  });

  it('names the one others can import when the copies are all new', () => {
    const [{ original }] = newCopies(copiedFunctions([digest, erase, shared]), [], notOnMaster);

    expect(original.path).toBe(shared.path);
  });

  it('allows the files in the baseline, and no third one', () => {
    const allowed = [{ name: 'json', files: [digest.path, erase.path], reason: 'ADR' }];

    expect(newCopies(copiedFunctions([digest, erase]), allowed, notOnMaster)).toEqual([]);
    expect(newCopies(copiedFunctions([digest, erase, shared]), allowed, notOnMaster)).toEqual([
      expect.objectContaining({ copies: [expect.objectContaining({ path: shared.path })] }),
    ]);
  });

  it('drops from the baseline a copy that is gone, so it cannot come back', () => {
    const allowed = [
      { name: 'json', files: [digest.path, erase.path, shared.path], reason: 'ADR' },
    ];

    expect(withoutGoneCopies(copiedFunctions([digest, erase]), allowed)).toEqual([
      { name: 'json', files: [digest.path, erase.path], reason: 'ADR' },
    ]);
    expect(withoutGoneCopies(copiedFunctions([digest]), allowed)).toEqual([]);
  });
});

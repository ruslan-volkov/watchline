import { checkExports } from './exports';

const entry = (content: string) => ({ path: 'packages/domain/src/index.ts', content });
const app = (content: string) => ({ path: 'apps/web/src/page.ts', content });
const packageTest = (content: string) => ({
  path: 'packages/domain/src/watch/today.test.ts',
  content,
});

const usesToday = app("import { today } from '@watchline/domain';");

describe('unused exports', () => {
  const unusedIn = (...files: { path: string; content: string }[]) =>
    checkExports(files).unused.map(({ name }) => name);

  it('reports a re-exported value nothing imports by package name', () => {
    expect(unusedIn(entry("export { today, isOverdue } from './watch/today';"), usesToday)).toEqual(
      ['isOverdue'],
    );
  });

  it('reports a value declared in the entry point itself', () => {
    expect(
      unusedIn(entry('export const today = 1;\nexport function isOverdue() {}'), usesToday),
    ).toEqual(['isOverdue']);
  });

  it('ignores types, however they are exported', () => {
    expect(
      unusedIn(
        entry(
          "export { today, type Run } from './watch/today';\nexport type { Row } from './watch/row';\nexport interface Card {}",
        ),
        usesToday,
      ),
    ).toEqual([]);
  });

  it('does not count a relative import, or another package’s export of the same name', () => {
    expect(
      unusedIn(
        entry("export { today } from './watch/today';"),
        app("import { today } from '../today';\nimport { today as other } from '@watchline/i18n';"),
      ),
    ).toEqual(['today']);
  });

  it('counts an aliased import, a re-export and a namespace import', () => {
    const domain = entry("export { today } from './watch/today';");
    expect(unusedIn(domain, app("import { today as t } from '@watchline/domain';"))).toEqual([]);
    expect(unusedIn(domain, app("export { today } from '@watchline/domain';"))).toEqual([]);
    expect(unusedIn(domain, app("import * as domain from '@watchline/domain';"))).toEqual([]);
  });
});

describe('tests that bypass the entry point', () => {
  const bypassedIn = (content: string) =>
    checkExports([
      entry("export { today, type Run } from './watch/today';"),
      usesToday,
      packageTest(content),
    ]).bypassed;

  it('reports a public value imported from its file or from the entry by relative path', () => {
    const report = [
      {
        path: 'packages/domain/src/watch/today.test.ts',
        name: 'today',
        packageName: '@watchline/domain',
      },
    ];
    expect(bypassedIn("import { today } from './today';")).toEqual(report);
    expect(bypassedIn("import { today } from '../index';")).toEqual(report);
  });

  it('allows the package name, an internal, a type, and the same name from another file', () => {
    expect(bypassedIn("import { today } from '@watchline/domain';")).toEqual([]);
    expect(bypassedIn("import { startOfDay } from './today';")).toEqual([]);
    expect(bypassedIn("import type { Run } from './today';")).toEqual([]);
    expect(bypassedIn("import { today } from './fakeToday';")).toEqual([]);
  });

  it('leaves the package’s own source free to import by relative path', () => {
    const { bypassed } = checkExports([
      entry("export { today } from './watch/today';"),
      {
        path: 'packages/domain/src/watch/timeline.ts',
        content: "import { today } from './today';",
      },
    ]);
    expect(bypassed).toEqual([]);
  });
});

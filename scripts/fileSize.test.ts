import { oversizedFiles } from './fileSize';

describe('oversizedFiles', () => {
  it('passes a file at 5000 tokens and reports one just over it with its estimate', () => {
    const files = [
      { path: 'packages/domain/src/under.ts', content: 'x'.repeat(19_999) },
      { path: 'packages/domain/src/at.ts', content: 'x'.repeat(20_000) },
      { path: 'packages/domain/src/over.ts', content: 'x'.repeat(20_001) },
    ];

    expect(oversizedFiles(files)).toEqual([{ path: 'packages/domain/src/over.ts', tokens: 5001 }]);
  });

  it('reports every oversized file together, whichever checked extension it has', () => {
    const files = [
      { path: 'supabase/tests/set_status.test.sql', content: 'x'.repeat(24_000) },
      { path: 'apps/mobile/app/(tabs)/index.tsx', content: 'x'.repeat(100) },
      { path: 'lefthook.yml', content: 'x'.repeat(30_000) },
      { path: 'stryker.config.mjs', content: 'x'.repeat(40_002) },
    ];

    expect(oversizedFiles(files)).toEqual([
      { path: 'supabase/tests/set_status.test.sql', tokens: 6000 },
      { path: 'lefthook.yml', tokens: 7500 },
      { path: 'stryker.config.mjs', tokens: 10_001 },
    ]);
  });

  it('ignores prose, data and any extension it does not check, whatever their size', () => {
    const huge = 'x'.repeat(60_000);
    const files = [
      { path: 'FORMATION-DEPLOIEMENT.md', content: huge },
      { path: 'package-lock.json', content: huge },
      { path: 'apps/mobile/assets/logo.svg', content: huge },
      { path: 'Dockerfile', content: huge },
    ];

    expect(oversizedFiles(files)).toEqual([]);
  });

  it('ignores GitHub workflows, whose split would change how they run', () => {
    const files = [
      { path: '.github/workflows/agent-implement-spec.yml', content: 'x'.repeat(40_000) },
    ];

    expect(oversizedFiles(files)).toEqual([]);
  });

  it('ignores third-party agent skills, which are copied from upstream as-is', () => {
    const files = [
      { path: '.claude/skills/impeccable/scripts/live-browser.js', content: 'x'.repeat(40_000) },
    ];

    expect(oversizedFiles(files)).toEqual([]);
  });

  it('ignores the generated database types', () => {
    const files = [{ path: 'packages/domain/src/db.ts', content: 'x'.repeat(60_000) }];

    expect(oversizedFiles(files)).toEqual([]);
  });
});

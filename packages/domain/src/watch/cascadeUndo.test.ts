import { cascadeUndo } from '@watchline/domain';

describe('cascadeUndo: what Undo does after a Cascade', () => {
  it('Removes the entry the Cascade created', () => {
    expect(cascadeUndo(null)).toEqual({ remove: true });
  });

  it.each([
    ['Plan to Watch', 'plan_to_watch'],
    ['Dropped', 'dropped'],
  ] as const)('Unmarks, then puts a Series that was %s back', (_case, before) => {
    expect(cascadeUndo(before)).toEqual({ remove: false, restore: before });
  });

  it('Unmarks a Series that was Watching, and keeps it Watching', () => {
    expect(cascadeUndo('watching')).toEqual({ remove: false, restore: 'watching' });
  });

  it('only Unmarks a Series that was Completed: Completed again would Mark them back', () => {
    expect(cascadeUndo('completed')).toEqual({ remove: false, restore: null });
  });
});

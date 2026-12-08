import { isSearchShortcut, resultAfterKey } from './keyboard';

const key = (over: Partial<Parameters<typeof isSearchShortcut>[0]> = {}) => ({
  key: '/',
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  target: { tagName: 'BODY', isContentEditable: false },
  ...over,
});

describe('isSearchShortcut', () => {
  it('takes `/` anywhere on the page as the way to the search field', () => {
    expect(isSearchShortcut(key())).toBe(true);
    expect(isSearchShortcut(key({ target: { tagName: 'A', isContentEditable: false } }))).toBe(
      true,
    );
  });

  it('leaves `/` to a field the User is typing in', () => {
    for (const tagName of ['INPUT', 'TEXTAREA', 'SELECT']) {
      expect(isSearchShortcut(key({ target: { tagName, isContentEditable: false } }))).toBe(false);
    }
    expect(isSearchShortcut(key({ target: { tagName: 'DIV', isContentEditable: true } }))).toBe(
      false,
    );
  });

  it('leaves other keys and browser shortcuts alone', () => {
    expect(isSearchShortcut(key({ key: 's' }))).toBe(false);
    expect(isSearchShortcut(key({ ctrlKey: true }))).toBe(false);
    expect(isSearchShortcut(key({ metaKey: true }))).toBe(false);
    expect(isSearchShortcut(key({ altKey: true }))).toBe(false);
  });
});

describe('resultAfterKey', () => {
  it('goes from the search field to the first result with the down arrow', () => {
    expect(resultAfterKey({ key: 'ArrowDown', current: 'field', count: 3 })).toBe(0);
  });

  it('moves down and up through the results', () => {
    expect(resultAfterKey({ key: 'ArrowDown', current: 0, count: 3 })).toBe(1);
    expect(resultAfterKey({ key: 'ArrowUp', current: 2, count: 3 })).toBe(1);
  });

  it('stays on the last result at the bottom of the list', () => {
    expect(resultAfterKey({ key: 'ArrowDown', current: 2, count: 3 })).toBe(2);
  });

  it('goes back to the search field above the first result', () => {
    expect(resultAfterKey({ key: 'ArrowUp', current: 0, count: 3 })).toBe('field');
  });

  it('does nothing with no results, from outside them, or for other keys', () => {
    expect(resultAfterKey({ key: 'ArrowDown', current: 'field', count: 0 })).toBeNull();
    expect(resultAfterKey({ key: 'ArrowUp', current: 'field', count: 3 })).toBeNull();
    expect(resultAfterKey({ key: 'ArrowDown', current: null, count: 3 })).toBeNull();
    expect(resultAfterKey({ key: 'Enter', current: 1, count: 3 })).toBeNull();
  });
});

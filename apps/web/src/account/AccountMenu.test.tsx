/** @jest-environment jsdom */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';

import { useAuth } from '@watchline/client';
import { i18n } from '../i18n/i18n';
import { AccountMenu } from './AccountMenu';

jest.mock('@watchline/client', () => ({ useAuth: jest.fn() }));
jest.mock('@tanstack/react-router', () => ({
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => (
    <a href={to}>{children}</a>
  ),
}));
jest.mock('../lib/AnalyticsField', () => ({ AnalyticsField: () => null }));

const { prototype } = HTMLDialogElement;

let root: Root;

beforeAll(() => {
  prototype.showModal = function showModal() {
    this.open = true;
  };
  prototype.close = function close() {
    this.open = false;
    this.dispatchEvent(new Event('close'));
  };
});

beforeEach(() => i18n.changeLanguage('en'));

afterEach(() => {
  act(() => root.unmount());
  document.body.replaceChildren();
});

const user = { user: { id: 'u1' } };
const guest = { user: { id: 'g1', is_anonymous: true } };

function openMenu(session: object | null, deleteAccount = jest.fn(async () => {})) {
  const profile = session && { username: 'ada' };
  jest.mocked(useAuth).mockReturnValue({ session, profile, deleteAccount } as never);
  root = createRoot(document.body.appendChild(document.createElement('div')));
  act(() =>
    root.render(
      <I18nextProvider i18n={i18n}>
        <AccountMenu />
      </I18nextProvider>,
    ),
  );
  act(() => document.querySelector<HTMLElement>('[aria-expanded]')?.click());
  return deleteAccount;
}

const dialog = () => document.querySelector<HTMLDialogElement>('dialog[open]');
const button = (name: string, within: ParentNode | null = document) =>
  [...(within?.querySelectorAll('button') ?? [])].find((found) => found.textContent === name);
const press = (name: string, within?: ParentNode | null) =>
  act(async () => button(name, within)?.click());

function heldDeletion() {
  let settle = { succeed: () => {}, fail: () => {} };
  const deleteAccount = jest.fn(
    () =>
      new Promise<void>((resolve, reject) => {
        settle = { succeed: resolve, fail: () => reject(new Error('internal error')) };
      }),
  );
  return {
    deleteAccount,
    succeed: () => act(async () => settle.succeed()),
    fail: () => act(async () => settle.fail()),
  };
}

describe('Delete Account in the account menu', () => {
  it.each([
    ['a Guest', guest, 'End the trial'],
    ['a visitor with no session', null, 'Settings'],
  ])('is not offered to %s', (_who, session, shown) => {
    openMenu(session);

    expect(button(shown)).toBeDefined();
    expect(button('Delete my account')).toBeUndefined();
  });

  it('asks a User first, deleting nothing when they cancel', async () => {
    const deleteAccount = openMenu(user);

    await press('Delete my account');
    expect(dialog()?.textContent).toContain('Delete your account?');
    expect(dialog()?.textContent).toContain('Nothing can be recovered.');
    await press('Cancel', dialog());

    expect(dialog()).toBeNull();
    expect(deleteAccount).not.toHaveBeenCalled();
  });

  it('deletes the account once, however often the person presses', async () => {
    const { deleteAccount, succeed } = heldDeletion();
    openMenu(user, deleteAccount);
    await press('Delete my account');

    await press('Delete', dialog());
    await press('Deleting…', dialog());
    await press('Cancel', dialog());

    expect(dialog()).not.toBeNull();
    await succeed();
    expect(deleteAccount).toHaveBeenCalledTimes(1);
    expect(dialog()).toBeNull();
  });

  it('cannot be dismissed with Escape while the account is being deleted', async () => {
    const { deleteAccount, succeed } = heldDeletion();
    openMenu(user, deleteAccount);
    await press('Delete my account');
    const dismissed = () => {
      const cancel = new Event('cancel', { cancelable: true });
      act(() => dialog()?.dispatchEvent(cancel));
      return !cancel.defaultPrevented;
    };

    expect(dismissed()).toBe(true);
    await press('Delete', dialog());
    expect(dismissed()).toBe(false);
    await succeed();
  });

  it('says when it failed, and lets the person try again', async () => {
    const { deleteAccount, succeed, fail } = heldDeletion();
    openMenu(user, deleteAccount);
    await press('Delete my account');
    expect(dialog()?.querySelector('[role="alert"]')).toBeNull();

    await press('Delete', dialog());
    await fail();

    expect(dialog()?.querySelector('[role="alert"]')?.textContent).toContain('Account not deleted');
    await press('Delete', dialog());
    await succeed();
    expect(deleteAccount).toHaveBeenCalledTimes(2);
    expect(dialog()).toBeNull();
  });
});

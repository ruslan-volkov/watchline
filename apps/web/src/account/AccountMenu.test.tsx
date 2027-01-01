/** @jest-environment jsdom */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';

import { useAuth } from '@watchline/client';
import { i18n } from '../i18n/i18n';
import { pressKey, settlePopups } from '../lib/fakePopupEvents';
import { AccountMenu } from './AccountMenu';

jest.mock('@watchline/client', () => ({ useAuth: jest.fn() }));
jest.mock('@tanstack/react-router', () => ({
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => (
    <a href={to}>{children}</a>
  ),
}));
jest.mock('../lib/AnalyticsField', () => ({ AnalyticsField: () => null }));

let root: Root;

beforeEach(() => i18n.changeLanguage('en'));

afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
});

const user = { user: { id: 'u1' } };
const guest = { user: { id: 'g1', is_anonymous: true } };

const trigger = () => document.querySelector<HTMLElement>('[aria-haspopup="dialog"]');

async function openMenu(session: object | null, deleteAccount = jest.fn(async () => {})) {
  const profile = session && { username: 'ada' };
  jest.mocked(useAuth).mockReturnValue({ session, profile, deleteAccount } as never);
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () =>
    root.render(
      <I18nextProvider i18n={i18n}>
        <AccountMenu />
      </I18nextProvider>,
    ),
  );
  await act(async () => trigger()?.focus());
  await act(async () => trigger()?.click());
  await settle();
  return deleteAccount;
}

const panel = () => document.querySelector<HTMLElement>('[data-slot="popover-content"]');
const dialog = () =>
  document.querySelector<HTMLElement>('[data-slot="dialog-content"]:not([data-closed])');
const button = (name: string, within: ParentNode | null = document) =>
  [...(within?.querySelectorAll('button') ?? [])].find((found) => found.textContent === name);
const settle = settlePopups;
const press = async (name: string, within?: ParentNode | null) => {
  await act(async () => button(name, within)?.click());
  await settle();
};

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

describe('the account menu', () => {
  it('opens a panel with the focus inside, and Escape gives it back to its button', async () => {
    await openMenu(user);

    expect(panel()).not.toBeNull();
    expect(panel()?.contains(document.activeElement)).toBe(true);
    await pressKey('Escape');

    expect(panel()).toBeNull();
    expect(document.activeElement).toBe(trigger());
  });

  it('offers Sign out of a full account without the red of destructive actions', async () => {
    await openMenu(user);

    expect(button('Sign out')?.className).not.toMatch(/destructive/);
  });

  it('closes a dialog opened from it on Escape, and the panel stays', async () => {
    await openMenu(user);
    await press('Delete my account');
    expect(dialog()).not.toBeNull();

    await pressKey('Escape');

    expect(dialog()).toBeNull();
    expect(panel()).not.toBeNull();
    expect(document.activeElement).toBe(button('Delete my account'));
  });
});

describe('Delete Account in the account menu', () => {
  it.each([
    ['a Guest', guest, 'End the trial'],
    ['a visitor with no session', null, 'Settings'],
  ])('is not offered to %s', async (_who, session, shown) => {
    await openMenu(session);

    expect(button(shown)).toBeDefined();
    expect(button('Delete my account')).toBeUndefined();
  });

  it('asks a User first, deleting nothing when they cancel', async () => {
    const deleteAccount = await openMenu(user);

    await press('Delete my account');
    expect(dialog()?.textContent).toContain('Delete your account?');
    expect(dialog()?.textContent).toContain('Nothing can be recovered.');
    await press('Cancel', dialog());

    expect(dialog()).toBeNull();
    expect(deleteAccount).not.toHaveBeenCalled();
  });

  it('deletes the account once, however often the person presses', async () => {
    const { deleteAccount, succeed } = heldDeletion();
    await openMenu(user, deleteAccount);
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
    await openMenu(user, deleteAccount);
    await press('Delete my account');

    await press('Delete', dialog());
    await pressKey('Escape');

    expect(dialog()).not.toBeNull();
    await succeed();
  });

  it('says when it failed, and lets the person try again', async () => {
    const { deleteAccount, succeed, fail } = heldDeletion();
    await openMenu(user, deleteAccount);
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

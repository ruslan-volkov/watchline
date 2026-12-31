/** @jest-environment jsdom */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';

import { Announcer } from '../announce/Announcer';
import { announce } from '../announce/announcements';
import { i18n } from '../i18n/i18n';
import { toasts } from './appToasts';
import { Toaster } from './Toaster';

let root: Root;

beforeEach(async () => {
  jest.useFakeTimers();
  await i18n.changeLanguage('en');
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () =>
    root.render(
      <I18nextProvider i18n={i18n}>
        <Announcer />
        <Toaster />
      </I18nextProvider>,
    ),
  );
});

afterEach(async () => {
  for (const toast of toasts.getState()) act(() => toasts.dismiss(toast.id));
  await act(async () => root.unmount());
  document.body.replaceChildren();
  jest.useRealTimers();
});

const statusRegions = () => [...document.querySelectorAll('[role="status"]')];
const notifications = () => document.querySelector('[aria-label="Notifications"]');
const buttonsIn = (element: Element | null | undefined) =>
  [...(element?.querySelectorAll('button') ?? [])].map((button) => button.textContent);

describe('the announcements and the toasts', () => {
  it('have one status region, there before anything is announced', () => {
    expect(statusRegions()).toHaveLength(1);
    expect(statusRegions()[0]?.textContent).toBe('');
  });

  it('announce what a page asks for in that region', () => {
    act(() => announce('12 results'));

    expect(statusRegions()[0]?.textContent).toBe('12 results');
  });

  it('announce a toast there, and keep its buttons out of the region', () => {
    act(() => toasts.cascaded(3, () => {}));

    expect(statusRegions()).toHaveLength(1);
    expect(statusRegions()[0]?.textContent).toBe('3 episodes marked watched');
    expect(buttonsIn(statusRegions()[0])).toEqual([]);
  });

  it('keep several toasts readable, each with its own buttons in the Notifications region', () => {
    act(() => toasts.cascaded(2, () => {}));
    act(() =>
      toasts.removed(
        () => {},
        () => {},
      ),
    );

    const shown = [...(notifications()?.querySelectorAll('li') ?? [])];
    expect(shown.map((toast) => toast.querySelector('p')?.textContent)).toEqual([
      '2 episodes marked watched',
      'Removed from your lists',
    ]);
    expect(shown.map(buttonsIn)).toEqual([
      ['Undo', 'Close'],
      ['Undo', 'Close'],
    ]);
    expect(statusRegions()[0]?.textContent).toBe('Removed from your lists');
  });

  it('keep a Remove toast until it is dismissed, and close the others after 5 seconds', () => {
    act(() => toasts.cascaded(2, () => {}));
    act(() =>
      toasts.removed(
        () => {},
        () => {},
      ),
    );

    act(() => jest.advanceTimersByTime(5_000));

    expect(buttonsIn(notifications())).toEqual(['Undo', 'Close']);
    expect(notifications()?.textContent).toContain('Removed from your lists');
  });
});

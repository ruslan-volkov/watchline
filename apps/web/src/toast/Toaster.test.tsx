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
  it('name what a Mark Marked, and offer to Undo it', () => {
    act(() =>
      toasts.marked(
        { title: 'Severance', episode: { seasonNumber: 2, episodeNumber: 5 } },
        () => {},
      ),
    );

    expect(notifications()?.querySelector('p')?.textContent).toBe('Severance S2 E5 watched');
    expect(statusRegions()[0]?.textContent).toBe('Severance S2 E5 watched');
    expect(buttonsIn(notifications())).toEqual(['Undo', 'Close']);
  });

  it('keep a Mark toast open while the pointer is over it, and close it 5 seconds later', () => {
    act(() => toasts.marked({ title: 'Dune' }, () => {}));
    const toast = notifications()?.querySelector('li');

    act(() => {
      toast?.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    });
    act(() => jest.advanceTimersByTime(30_000));
    expect(notifications()?.textContent).toContain('Dune watched');

    act(() => {
      toast?.dispatchEvent(
        new MouseEvent('mouseout', { bubbles: true, relatedTarget: document.body }),
      );
    });
    act(() => jest.advanceTimersByTime(5_100));
    expect(notifications()?.querySelectorAll('li')).toHaveLength(0);
  });

  it('keep a Cascade toast open while it holds the focus, and close it once the focus leaves', () => {
    act(() => toasts.cascaded(3, () => {}));
    const [undo] = [...(notifications()?.querySelectorAll('button') ?? [])];
    const outside = document.body.appendChild(document.createElement('button'));

    act(() => undo?.focus());
    act(() => jest.advanceTimersByTime(30_000));
    expect(notifications()?.textContent).toContain('3 episodes marked watched');

    act(() => outside.focus());
    act(() => jest.advanceTimersByTime(5_100));
    expect(notifications()?.querySelectorAll('li')).toHaveLength(0);
  });

  it('show a Mark toast in French', async () => {
    await act(async () => i18n.changeLanguage('fr'));
    act(() =>
      toasts.marked(
        { title: 'Severance', episode: { seasonNumber: 2, episodeNumber: 5 } },
        () => {},
      ),
    );

    expect(notifications()?.querySelector('p')?.textContent).toBe('Severance S2 E5 marqué vu');
  });
});

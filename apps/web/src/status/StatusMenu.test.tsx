/** @jest-environment jsdom */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';

import type { WatchStatus } from '@watchline/domain';
import { i18n } from '../i18n/i18n';
import { pressKey, settlePopups } from '../lib/fakePopupEvents';
import { StatusMenu } from './StatusMenu';

let root: Root;
const onPick = jest.fn();

beforeEach(async () => {
  await i18n.changeLanguage('en');
  onPick.mockReset();
  root = createRoot(document.body.appendChild(document.createElement('div')));
});

afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
});

async function show(
  status: WatchStatus | null,
  unavailable: Partial<Record<WatchStatus, string>> = {},
) {
  await act(async () =>
    root.render(
      <I18nextProvider i18n={i18n}>
        <StatusMenu
          title="High Tide"
          status={status}
          unavailable={unavailable}
          busy={false}
          onPick={onPick}
        />
      </I18nextProvider>,
    ),
  );
}

const trigger = () => document.querySelector<HTMLElement>('[role="combobox"]');
const options = () => [...document.querySelectorAll<HTMLElement>('[role="option"]')];
const option = (name: string) => options().find((found) => found.textContent?.startsWith(name));
const focused = () => document.activeElement?.textContent;

async function choose(found: HTMLElement | undefined) {
  await act(async () => {
    found?.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    found?.click();
  });
  await settlePopups();
}

async function open() {
  await act(async () => trigger()?.click());
  await settlePopups();
}

describe('the Status menu', () => {
  it('reads "Track" on an untracked title and offers the three Statuses it can be Tracked at', async () => {
    await show(null);

    expect(trigger()?.getAttribute('aria-label')).toBe('Track High Tide as…');
    expect(trigger()?.textContent).toBe('Track');
    await open();
    expect(options().map((found) => found.textContent)).toEqual([
      'Plan to watch',
      'Watching',
      'Completed',
    ]);
  });

  it('writes the Status in words beside its colour, and offers all four with it chosen', async () => {
    await show('watching');

    expect(trigger()?.getAttribute('aria-label')).toBe('Status of High Tide');
    expect(trigger()?.textContent).toBe('Watching');
    await open();
    expect(options()).toHaveLength(4);
    expect(option('Watching')?.getAttribute('aria-selected')).toBe('true');
  });

  it('says why a Status can’t be chosen, and doesn’t pick it', async () => {
    await show('watching', { completed: 'Not all out yet' });
    await open();

    const completed = option('Completed');
    expect(completed?.textContent).toBe('CompletedNot all out yet');
    expect(completed?.getAttribute('aria-disabled')).toBe('true');
    await choose(completed);
    expect(onPick).not.toHaveBeenCalled();
  });

  it('moves with the arrow keys, and gives the focus back to its button on Escape', async () => {
    await show(null);
    await act(async () => trigger()?.focus());
    await pressKey('ArrowDown');
    await settlePopups();
    expect(focused()).toBe('Plan to watch');

    await pressKey('ArrowDown');
    expect(focused()).toBe('Watching');
    await pressKey('Escape');
    await settlePopups();

    expect(document.activeElement).toBe(trigger());
    expect(onPick).not.toHaveBeenCalled();
  });

  it('picks the chosen Status', async () => {
    await show('watching');
    await open();

    await choose(option('Completed'));

    expect(onPick).toHaveBeenCalledWith('completed');
  });
});

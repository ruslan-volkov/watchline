/** @jest-environment jsdom */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';

import { i18n } from '../i18n/i18n';
import { pressKey } from '../lib/fakePopupEvents';
import { TrackMenu } from './TrackMenu';

let root: Root;
const onTrack = jest.fn();

beforeEach(async () => {
  await i18n.changeLanguage('en');
  onTrack.mockReset();
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () =>
    root.render(
      <I18nextProvider i18n={i18n}>
        <TrackMenu title="High Tide" busy={false} onTrack={onTrack} />
      </I18nextProvider>,
    ),
  );
});

afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
});

const trigger = () => document.querySelector<HTMLElement>('[aria-label="Add High Tide as…"]');
const menu = () => document.querySelector<HTMLElement>('[role="menu"]');
const choices = () => [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')];
const focused = () => document.activeElement?.textContent;
const press = pressKey;

async function openWithTheKeyboard() {
  await act(async () => trigger()?.focus());
  await press('ArrowDown');
}

describe('the Track menu', () => {
  it('opens a menu of the three Statuses a title is Tracked at', async () => {
    await act(async () => trigger()?.click());

    expect(trigger()?.getAttribute('aria-expanded')).toBe('true');
    expect(choices().map((choice) => choice.textContent)).toEqual([
      'Plan to watch',
      'Watching',
      'Completed',
    ]);
  });

  it('moves the focus into the menu and between its choices with the arrow keys', async () => {
    await openWithTheKeyboard();
    expect(menu()).not.toBeNull();
    expect(focused()).toBe('Plan to watch');

    await press('ArrowDown');
    expect(focused()).toBe('Watching');
    await press('ArrowUp');
    expect(focused()).toBe('Plan to watch');
  });

  it('closes on Escape and gives the focus back to its button', async () => {
    await openWithTheKeyboard();

    await press('Escape');

    expect(menu()).toBeNull();
    expect(document.activeElement).toBe(trigger());
  });

  it('Tracks at the chosen Status and closes', async () => {
    await act(async () => trigger()?.click());

    await act(async () => choices()[1]?.click());

    expect(onTrack).toHaveBeenCalledWith('watching');
    expect(menu()).toBeNull();
  });
});

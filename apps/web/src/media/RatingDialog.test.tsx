/** @jest-environment jsdom */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';

import { i18n } from '../i18n/i18n';
import { pressKey, settlePopups } from '../lib/fakePopupEvents';
import { RatingDialog } from './RatingDialog';

let root: Root;
const onSave = jest.fn(async () => {});
const onClose = jest.fn();

const settle = settlePopups;

beforeEach(async () => {
  await i18n.changeLanguage('en');
  onSave.mockClear();
  onClose.mockClear();
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () =>
    root.render(
      <I18nextProvider i18n={i18n}>
        <RatingDialog
          open
          title="High Tide"
          initialRating={3}
          initialNotes={null}
          onSave={onSave}
          onClose={onClose}
        />
      </I18nextProvider>,
    ),
  );
  await settle();
});

afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
});

const dialog = () => document.querySelector<HTMLElement>('[role="dialog"]');
const button = (name: string) =>
  [...document.querySelectorAll('button')].find((found) => found.textContent === name);
const ratingField = () => document.querySelector<HTMLElement>('[role="combobox"]');
const press = pressKey;

describe('the Rating dialog', () => {
  it('is a dialog named by its title, with the focus inside', () => {
    const title = document.getElementById(dialog()?.getAttribute('aria-labelledby') ?? '');

    expect(title?.textContent).toBe('Rate High Tide');
    expect(dialog()?.contains(document.activeElement)).toBe(true);
  });

  it('offers the Rating in a list drawn in the look, with the current one chosen', async () => {
    expect(ratingField()?.textContent).toContain('3 / 5');

    await act(async () => ratingField()?.click());
    await settle();

    const options = [...document.querySelectorAll('[role="option"]')];
    expect(options.map((option) => option.textContent)).toContain('3.5 / 5');
    expect(
      options.find((option) => option.getAttribute('aria-selected') === 'true')?.textContent,
    ).toBe('3 / 5');
  });

  it('saves the Rating chosen with the keyboard', async () => {
    await act(async () => ratingField()?.focus());
    await press('ArrowDown');
    await settle();
    const highlighted = () => document.activeElement?.textContent;
    expect(highlighted()).toBe('3 / 5');

    await press('ArrowDown');
    expect(highlighted()).toBe('3.5 / 5');
    await act(async () => (document.activeElement as HTMLElement | null)?.click());
    await settle();
    await act(async () => button('Save')?.click());

    expect(onSave).toHaveBeenCalledWith(3.5, null);
  });

  it('closes with Escape', async () => {
    await press('Escape');

    expect(onClose).toHaveBeenCalled();
  });
});

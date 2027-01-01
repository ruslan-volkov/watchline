/** @jest-environment jsdom */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';

import { i18n } from '../i18n/i18n';
import { buttonNamed } from '../lib/renderFakes';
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
const button = buttonNamed;
const stars = () => dialog()?.querySelector<HTMLInputElement>('input[type="range"]');
const press = pressKey;

describe('the Rating dialog', () => {
  it('is a dialog named by its title, with the focus on the stars, so no keyboard opens on a phone', () => {
    const title = document.getElementById(dialog()?.getAttribute('aria-labelledby') ?? '');

    expect(title?.textContent).toBe('Rate High Tide');
    expect(document.activeElement).toBe(stars());
  });

  it('shows the current Rating as stars, and saves the star pressed', async () => {
    expect(stars()?.getAttribute('aria-valuetext')).toBe('3 out of 5');

    await act(async () => dialog()?.querySelector<HTMLElement>('[data-value="4.5"]')?.click());
    expect(stars()?.getAttribute('aria-valuetext')).toBe('4.5 out of 5');
    expect(onSave).not.toHaveBeenCalled();
    await act(async () => button('Save')?.click());

    expect(onSave).toHaveBeenCalledWith(4.5, null);
  });

  it('saves the Rating chosen with the keyboard', async () => {
    await act(async () => stars()?.focus());
    await press('ArrowRight');
    await act(async () => button('Save')?.focus());
    await act(async () => button('Save')?.click());

    expect(onSave).toHaveBeenCalledWith(3.5, null);
  });

  it('clears the Rating', async () => {
    await act(async () => button('Clear rating')?.click());
    await act(async () => button('Save')?.click());

    expect(onSave).toHaveBeenCalledWith(null, null);
  });

  it('closes with Escape', async () => {
    await press('Escape');

    expect(onClose).toHaveBeenCalled();
  });
});

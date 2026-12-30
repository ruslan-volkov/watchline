/** @jest-environment jsdom */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

import { useMenu } from './useMenu';

function Menu() {
  const { open, menu, panelId, toggle, close } = useMenu();
  return (
    <div ref={menu}>
      <button type="button" aria-expanded={open} aria-controls={panelId} onClick={toggle} />
      {open ? <button type="button" id={panelId} onClick={close} /> : null}
    </div>
  );
}

describe('useMenu', () => {
  let root: Root;
  const button = () => document.querySelector<HTMLElement>('[aria-expanded]');
  const panel = () => document.getElementById(button()?.getAttribute('aria-controls') ?? '');
  const press = (key: string) =>
    act(() => document.dispatchEvent(new KeyboardEvent('keydown', { key })));
  const pointAt = (target?: Element | null) =>
    act(() => target?.dispatchEvent(new Event('pointerdown', { bubbles: true })));

  beforeEach(() => {
    const container = document.body.appendChild(document.createElement('div'));
    root = createRoot(container);
    act(() => root.render(<Menu />));
    act(() => button()?.click());
  });

  afterEach(() => {
    act(() => root.unmount());
    document.body.replaceChildren();
  });

  it('opens and closes from its button', () => {
    expect(panel()).not.toBeNull();
    act(() => button()?.click());
    expect(panel()).toBeNull();
    expect(button()?.getAttribute('aria-expanded')).toBe('false');
  });

  it('closes on Escape and keeps the focus where it was', () => {
    button()?.focus();
    press('Enter');
    expect(panel()).not.toBeNull();
    press('Escape');
    expect(panel()).toBeNull();
    expect(document.activeElement).toBe(button());
  });

  it('leaves Escape to a dialog opened from it', () => {
    const dialog = document.createElement('dialog');
    dialog.open = true;
    button()?.after(dialog);
    press('Escape');
    expect(panel()).not.toBeNull();
    dialog.open = false;
    press('Escape');
    expect(panel()).toBeNull();
  });

  it('closes on a press outside, not on one inside', () => {
    pointAt(panel());
    expect(panel()).not.toBeNull();
    pointAt(document.body);
    expect(panel()).toBeNull();
  });

  it('closes when a choice asks for it', () => {
    act(() => panel()?.click());
    expect(panel()).toBeNull();
  });
});

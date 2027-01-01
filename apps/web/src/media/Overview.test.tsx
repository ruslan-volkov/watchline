/** @jest-environment jsdom */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';

import { i18n } from '../i18n/i18n';
import { buttonNamed } from '../lib/renderFakes';
import { Overview } from './Overview';

let root: Root;
const height = (property: 'scrollHeight' | 'clientHeight', value: number) =>
  jest.spyOn(Element.prototype, property, 'get').mockReturnValue(value);

beforeEach(async () => {
  await i18n.changeLanguage('en');
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  height('clientHeight', 56);
  root = createRoot(document.body.appendChild(document.createElement('div')));
});

afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
  jest.restoreAllMocks();
  Reflect.deleteProperty(globalThis, 'ResizeObserver');
});

const show = () =>
  act(async () =>
    root.render(
      <I18nextProvider i18n={i18n}>
        <Overview overview="A coastal squad." />
      </I18nextProvider>,
    ),
  );
const press = (name: string) => act(async () => buttonNamed(name)?.click());

describe('the overview on a phone', () => {
  it('opens whole when it is cut, and folds back', async () => {
    height('scrollHeight', 200);
    await show();

    await press('Read more');
    expect(buttonNamed('Read more')).toBeUndefined();

    await press('Show less');
    expect(buttonNamed('Read more')).toBeDefined();
  });

  it('has no button when it fits', async () => {
    height('scrollHeight', 56);
    await show();

    expect(buttonNamed('Read more')).toBeUndefined();
  });
});

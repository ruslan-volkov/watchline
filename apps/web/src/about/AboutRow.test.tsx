import { act } from 'react';
import { I18nextProvider } from 'react-i18next';
import { createRoot } from 'test-renderer';

import { i18n } from '../i18n/i18n';
import { AboutRow } from './AboutRow';

jest.mock('../lib/bringIntoView', () => ({ bringIntoView: jest.fn() }));

afterEach(() => i18n.changeLanguage('en'));

async function renderRow() {
  const root = createRoot();
  await act(async () =>
    root.render(
      <I18nextProvider i18n={i18n}>
        <AboutRow />
      </I18nextProvider>,
    ),
  );
  const all = (type: string) => root.container.queryAll((node) => node.type === type);
  return {
    links: () => all('a').map((link) => link.props.href),
    notices: () => all('p').map((text) => text.children.join('')),
    isOpen: () => all('button').map((button) => button.props['aria-expanded']),
    click: () => act(async () => all('button')[0]?.props.onClick()),
  };
}

describe('the About row of the header’s menu', () => {
  it.each([
    [
      'en',
      'This application uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.',
    ],
    [
      'fr',
      'Cette application utilise TMDB et les API de TMDB, mais elle n’est ni soutenue, ni certifiée, ni approuvée de quelque manière que ce soit par TMDB.',
    ],
  ])('credits TMDB in %s once opened', async (language, notice) => {
    await i18n.changeLanguage(language);
    const row = await renderRow();
    expect(row.isOpen()).toEqual([false]);
    expect(row.notices()).toEqual([]);

    await row.click();

    expect(row.isOpen()).toEqual([true]);
    expect(row.notices()).toEqual([expect.stringContaining(notice)]);
    expect(row.links()).toEqual(['https://www.themoviedb.org']);
  });

  it('closes again', async () => {
    const row = await renderRow();

    await row.click();
    await row.click();

    expect(row.isOpen()).toEqual([false]);
    expect(row.notices()).toEqual([]);
  });
});

import { renderToStaticMarkup } from 'react-dom/server';
import { I18nextProvider } from 'react-i18next';

import { i18n } from '../i18n/i18n';
import { AboutSection } from './AboutSection';

afterEach(() => i18n.changeLanguage('en'));

describe('the About section of the header’s menu', () => {
  it.each([
    [
      'en',
      'Movie and series details and pictures come from TMDB.',
      'This application uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.',
    ],
    [
      'fr',
      'Les informations et les images des films et des séries viennent de TMDB.',
      'Cette application utilise TMDB et les API de TMDB, mais elle n’est ni soutenue, ni certifiée, ni approuvée de quelque manière que ce soit par TMDB.',
    ],
  ])('credits TMDB in %s', async (language, source, notice) => {
    await i18n.changeLanguage(language);

    const markup = renderToStaticMarkup(
      <I18nextProvider i18n={i18n}>
        <AboutSection />
      </I18nextProvider>,
    );

    expect(markup).toContain(source);
    expect(markup).toContain(notice);
    expect(markup).toContain('href="https://www.themoviedb.org"');
  });
});

import { LANGUAGES, sharedResources } from '@watchline/i18n';

import { webResources } from './messages';

const textsIn = (value: unknown): string[] =>
  typeof value === 'object' && value !== null
    ? Object.values(value).flatMap(textsIn)
    : [String(value)];

describe('the web’s messages', () => {
  it.each(LANGUAGES)('never use the app’s old name in %s', (language) => {
    const texts = textsIn([webResources[language], sharedResources[language]]);

    expect(texts).toContain('Ostensibly');
    expect(texts.filter((text) => /watchline/i.test(text))).toEqual([]);
  });
});

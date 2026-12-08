import { inLanguage } from './catalogue';

describe('a text in the reader’s Language (ADR 0012)', () => {
  const both = { fr: 'Comète', en: 'Comet' };

  it.each([
    ['fr', 'Comète'],
    ['en', 'Comet'],
  ] as const)('reads %p as %p when the Catalogue has both', (language, expected) => {
    expect(inLanguage(language, both, 'Kometa')).toBe(expected);
  });

  it('falls back to the other Language when the reader’s is missing', () => {
    expect(inLanguage('en', { fr: 'Comète', en: null }, 'Kometa')).toBe('Comète');
    expect(inLanguage('fr', { fr: null, en: 'Comet' }, 'Kometa')).toBe('Comet');
  });

  it('falls back to the original title when neither Language has it', () => {
    expect(inLanguage('en', { fr: null, en: null }, 'Kometa')).toBe('Kometa');
  });

  it('treats a blank text as missing', () => {
    expect(inLanguage('en', { fr: 'Comète', en: '  ' }, 'Kometa')).toBe('Comète');
    expect(inLanguage('fr', { fr: '', en: '' }, 'Kometa')).toBe('Kometa');
  });

  it('leaves a field with no last resort empty only when nothing has it', () => {
    expect(inLanguage('fr', { fr: null, en: null }, null)).toBeNull();
  });
});

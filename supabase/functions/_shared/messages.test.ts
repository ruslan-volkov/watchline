import { inEachLanguage } from './messages';
import type { Language } from './notify';

function textsIn(copy: unknown): string[] {
  if (typeof copy === 'string') return [copy];
  if (typeof copy === 'function') return [1, 2].map((count) => String(copy(count, count)));
  return Object.values(copy as object).flatMap(textsIn);
}

function everyText(language: Language): string[] {
  const texts: Record<Language, string[]> = { fr: [], en: [] };
  inEachLanguage((copy, each) => {
    texts[each] = textsIn(copy);
    return copy.nasConnected;
  });
  return texts[language];
}

describe('the texts the Edge Functions send', () => {
  it.each(['fr', 'en'] as const)('never name the app Watchline in %s', (language) => {
    const texts = everyText(language);
    expect(texts).not.toHaveLength(0);
    expect(texts.filter((text) => /watchline/i.test(text))).toEqual([]);
  });
});

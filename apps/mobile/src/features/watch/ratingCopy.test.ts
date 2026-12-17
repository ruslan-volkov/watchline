import { i18n } from '@/lib/i18n';

import { averageRatingText } from './ratingCopy';

describe('the average Rating on the library', () => {
  afterEach(() => i18n.changeLanguage('fr'));

  it.each([
    [3.5, '3,5', '3.5'],
    [4, '4,0', '4.0'],
    [3.25, '3,3', '3.3'],
  ])('writes %d with one decimal, as each Language does', async (average, french, english) => {
    expect(averageRatingText(average)).toBe(french);
    await i18n.changeLanguage('en');
    expect(averageRatingText(average)).toBe(english);
  });

  it('shows a dash when nothing is rated', () => {
    expect(averageRatingText(null)).toBe('—');
  });
});

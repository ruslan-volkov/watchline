import { LANGUAGES } from '@watchline/i18n';

import { WEB_NAMESPACE, webResources } from '../i18n/messages';
import { policies } from './policy';
import { policyLanguage } from './policyLanguage';
import { SECTION_IDS } from './policyShape';

const shapeOf = (language: (typeof LANGUAGES)[number]) =>
  SECTION_IDS.map((id) => [
    id,
    policies[language].sections[id].blocks.map((block) =>
      typeof block === 'string' ? 'text' : block.length,
    ),
  ]);

describe('the privacy policy', () => {
  it.each(LANGUAGES)('has exactly the listed sections in %s', (language) => {
    expect(Object.keys(policies[language].sections).sort()).toEqual([...SECTION_IDS].sort());
  });

  it('says as much in each section in both languages', () => {
    expect(shapeOf('fr')).toEqual(shapeOf('en'));
  });

  it.each(LANGUAGES)('names every company that receives data in %s', (language) => {
    const recipients = JSON.stringify(policies[language].sections.recipients);

    for (const name of [
      'Supabase',
      'PostHog',
      'Vercel',
      'TMDB',
      'Expo',
      'Apple',
      'Google',
      'Scaleway',
      'OVHcloud',
      'Cloudflare',
    ]) {
      expect(recipients).toContain(name);
    }
  });

  it.each(LANGUAGES)('says in %s that the phone’s age range stays on the phone', (language) => {
    const age = JSON.stringify(policies[language].sections.age);

    for (const name of ['App Store', 'Google Play']) expect(age).toContain(name);
  });

  it.each(LANGUAGES)('names the deletion button of the phone and of the web in %s', (language) => {
    const { button } = webResources[language][WEB_NAMESPACE].deleteAccount;
    const deletion = JSON.stringify(policies[language].sections['delete-account']);

    expect(deletion.split(button)).toHaveLength(3);
  });

  it.each(LANGUAGES)('never uses the app’s old name in %s', (language) => {
    expect(JSON.stringify(policies[language])).not.toMatch(/watchline/i);
  });
});

describe('the language asked for in the address', () => {
  it.each(LANGUAGES)('is %s when the address says so', (lang) => {
    expect(policyLanguage({ lang })).toEqual({ lang });
  });

  it.each([{}, { lang: 'de' }, { lang: '' }])('is left to the reader for %j', (raw) => {
    expect(policyLanguage(raw)).toEqual({});
  });
});

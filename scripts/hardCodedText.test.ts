import { lintFixture, type Report, reportsIn } from './lintFixture';

describe('the hard-coded text guard', () => {
  let reports: Report[];

  beforeAll(() => {
    reports = lintFixture('hardCodedText');
  });

  it('reports text in JSX, copy props, Alert.alert and copy properties, unless a line is ignored', () => {
    expect(reportsIn(reports, 'apps/web/src/Copy.tsx')).toEqual([
      "'Supprimer ce film ?'",
      "'Annuler'",
      "'Supprimer'",
      "'Mis en pause'",
      "'Réessaie plus tard'",
      "'Vue liste'",
      "'Vue calendrier'",
      '"Valider"',
      "'Fermer'",
      // biome-ignore lint/suspicious/noTemplateCurlyInString: the fixture's template literal, as written
      '`Rechercher dans ${count} films`',
      'Bonjour',
      "'Salut'",
      "'Oui'",
      "'Non'",
      "'Aucun'",
      'Watchline',
    ]);
  });

  it('reports the Android notification channel name on the phone', () => {
    expect(reportsIn(reports, 'apps/mobile/src/channel.ts')).toEqual(["'Notifications Watchline'"]);
  });

  it('reports prose in domain, and leaves its codes alone', () => {
    expect(reportsIn(reports, 'packages/domain/src/status.ts')).toEqual([
      "'Sur le NAS'",
      'Terminé · ',
      "'Date non annoncée'",
    ]);
  });

  it('leaves glyphs, testIDs, t() calls and tests alone', () => {
    expect(reportsIn(reports, 'apps/web/src/Clean.tsx')).toEqual([]);
    expect(reportsIn(reports, 'apps/web/src/Copy.test.tsx')).toEqual([]);
  });
});

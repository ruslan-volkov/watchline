import { AuthApiError, AuthRetryableFetchError } from '@supabase/supabase-js';
import type { AuthFailureReport } from '@watchline/client';

import { i18n } from '@/lib/i18n';

import { signInErrorMessage, signUpErrorMessage } from './authError';

const refused = (code: string) => new AuthApiError(`raw server text for ${code}`, 400, code);
const unreachable = new AuthRetryableFetchError('Failed to fetch', 0);
const ignore = () => undefined;

function reportsFrom(message: (error: unknown, report: (r: AuthFailureReport) => void) => string) {
  return (error: unknown) => {
    const reports: AuthFailureReport[] = [];
    message(error, (report) => reports.push(report));
    return reports;
  };
}

describe('signInErrorMessage', () => {
  afterEach(() => i18n.changeLanguage('fr'));

  it.each([
    ['fr', refused('invalid_credentials'), 'E-mail ou mot de passe incorrect.'],
    [
      'fr',
      refused('email_not_confirmed'),
      'Confirme d’abord ton adresse e-mail avec le lien reçu.',
    ],
    [
      'fr',
      refused('over_request_rate_limit'),
      'Trop de tentatives. Réessaie dans quelques minutes.',
    ],
    ['fr', unreachable, 'Ostensibly est injoignable. Vérifie ta connexion et réessaie.'],
    ['en', refused('invalid_credentials'), 'Wrong email or password.'],
    [
      'en',
      refused('email_not_confirmed'),
      'Confirm your email address first, with the link you received.',
    ],
    ['en', refused('over_request_rate_limit'), 'Too many attempts. Try again in a few minutes.'],
    ['en', unreachable, 'Ostensibly can’t be reached. Check your connection and try again.'],
  ])('in %s, explains %p', async (language, error, message) => {
    await i18n.changeLanguage(language);
    expect(signInErrorMessage(error, ignore)).toBe(message);
  });

  it.each([
    ['fr', 'La connexion a échoué. Réessaie.'],
    ['en', 'Sign-in failed. Try again.'],
  ])(
    'in %s, shows a general message for any other failure, never the raw one',
    async (language, message) => {
      await i18n.changeLanguage(language);
      for (const error of [refused('unexpected_failure'), new Error('boom'), 'boom']) {
        expect(signInErrorMessage(error, ignore)).toBe(message);
      }
    },
  );
});

describe('signUpErrorMessage', () => {
  afterEach(() => i18n.changeLanguage('fr'));

  it.each([
    ['fr', refused('email_exists'), 'Compte existant : cet e-mail a déjà un compte Ostensibly.'],
    [
      'fr',
      refused('user_already_exists'),
      'Compte existant : cet e-mail a déjà un compte Ostensibly.',
    ],
    [
      'fr',
      refused('weak_password'),
      'Choisis un mot de passe plus solide, de 6 caractères au moins.',
    ],
    ['fr', refused('email_address_invalid'), 'Cette adresse e-mail n’est pas valide.'],
    [
      'fr',
      refused('over_email_send_rate_limit'),
      'Trop de tentatives. Réessaie dans quelques minutes.',
    ],
    ['fr', unreachable, 'Ostensibly est injoignable. Vérifie ta connexion et réessaie.'],
    [
      'en',
      refused('email_exists'),
      'Account exists: this email already has an Ostensibly account.',
    ],
    ['en', refused('weak_password'), 'Choose a stronger password, at least 6 characters long.'],
    ['en', refused('email_address_invalid'), 'This email address isn’t valid.'],
    ['en', refused('over_request_rate_limit'), 'Too many attempts. Try again in a few minutes.'],
    ['en', unreachable, 'Ostensibly can’t be reached. Check your connection and try again.'],
  ])('in %s, explains %p', async (language, error, message) => {
    await i18n.changeLanguage(language);
    expect(signUpErrorMessage(error, ignore)).toBe(message);
  });

  it.each([
    ['fr', 'La création du compte a échoué. Réessaie.'],
    ['en', 'The account couldn’t be created. Try again.'],
  ])(
    'in %s, shows a general message for any other failure, never the raw one',
    async (language, message) => {
      await i18n.changeLanguage(language);
      for (const error of [refused('unexpected_failure'), new Error('boom'), 'boom']) {
        expect(signUpErrorMessage(error, ignore)).toBe(message);
      }
    },
  );
});

describe.each([
  [
    'signInErrorMessage',
    reportsFrom(signInErrorMessage),
    [
      refused('invalid_credentials'),
      refused('email_not_confirmed'),
      new AuthApiError('Rate limit', 429, 'over_request_rate_limit'),
    ],
  ],
  [
    'signUpErrorMessage',
    reportsFrom(signUpErrorMessage),
    [
      refused('email_exists'),
      refused('user_already_exists'),
      refused('weak_password'),
      refused('email_address_invalid'),
      new AuthApiError('Rate limit', 429, 'over_request_rate_limit'),
      new AuthApiError('Rate limit', 429, 'over_email_send_rate_limit'),
    ],
  ],
] as const)('%s Error Reports', (_name, reportsOf, known) => {
  it.each([...known, unreachable])('sends nothing for an outcome it explains (%p)', (error) => {
    expect(reportsOf(error)).toEqual([]);
  });

  it('sends one Error Report, fingerprinted by the code, for a code it does not know', () => {
    const reports = reportsOf(
      new AuthApiError('Refused for ada@example.com', 422, 'unexpected_failure'),
    );

    expect(reports.map(({ fingerprint }) => fingerprint)).toEqual(['auth:unexpected_failure']);
    expect(reports[0]?.error.message).toBe('unexpected_failure (status 422)');
  });

  it('sends one Error Report for a server error, even with a code it knows', () => {
    const reports = reportsOf(new AuthApiError('Boom', 500, 'over_request_rate_limit'));

    expect(reports.map(({ fingerprint }) => fingerprint)).toEqual(['auth:over_request_rate_limit']);
  });

  it('sends one Error Report when Auth answers with a gateway error', () => {
    expect(
      reportsOf(new AuthRetryableFetchError('Bad gateway', 503)).map(
        ({ fingerprint }) => fingerprint,
      ),
    ).toEqual(['auth:no_code']);
  });
});

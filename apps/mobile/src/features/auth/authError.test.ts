import { AuthApiError, AuthRetryableFetchError } from '@supabase/supabase-js';

import { i18n } from '@/lib/i18n';

import { signInErrorMessage, signUpErrorMessage } from './authError';

const refused = (code: string) => new AuthApiError(`raw server text for ${code}`, 400, code);
const unreachable = new AuthRetryableFetchError('Failed to fetch', 0);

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
    ['fr', unreachable, 'Watchline est injoignable. Vérifie ta connexion et réessaie.'],
    ['en', refused('invalid_credentials'), 'Wrong email or password.'],
    [
      'en',
      refused('email_not_confirmed'),
      'Confirm your email address first, with the link you received.',
    ],
    ['en', refused('over_request_rate_limit'), 'Too many attempts. Try again in a few minutes.'],
    ['en', unreachable, 'Watchline can’t be reached. Check your connection and try again.'],
  ])('in %s, explains %p', async (language, error, message) => {
    await i18n.changeLanguage(language);
    expect(signInErrorMessage(error)).toBe(message);
  });

  it.each([
    ['fr', 'La connexion a échoué. Réessaie.'],
    ['en', 'Sign-in failed. Try again.'],
  ])(
    'in %s, shows a general message for any other failure, never the raw one',
    async (language, message) => {
      await i18n.changeLanguage(language);
      for (const error of [refused('unexpected_failure'), new Error('boom'), 'boom']) {
        expect(signInErrorMessage(error)).toBe(message);
      }
    },
  );
});

describe('signUpErrorMessage', () => {
  afterEach(() => i18n.changeLanguage('fr'));

  it.each([
    ['fr', refused('email_exists'), 'Compte existant : cet e-mail a déjà un compte Watchline.'],
    [
      'fr',
      refused('user_already_exists'),
      'Compte existant : cet e-mail a déjà un compte Watchline.',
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
    ['fr', unreachable, 'Watchline est injoignable. Vérifie ta connexion et réessaie.'],
    ['en', refused('email_exists'), 'Account exists: this email already has a Watchline account.'],
    ['en', refused('weak_password'), 'Choose a stronger password, at least 6 characters long.'],
    ['en', refused('email_address_invalid'), 'This email address isn’t valid.'],
    ['en', refused('over_request_rate_limit'), 'Too many attempts. Try again in a few minutes.'],
    ['en', unreachable, 'Watchline can’t be reached. Check your connection and try again.'],
  ])('in %s, explains %p', async (language, error, message) => {
    await i18n.changeLanguage(language);
    expect(signUpErrorMessage(error)).toBe(message);
  });

  it.each([
    ['fr', 'La création du compte a échoué. Réessaie.'],
    ['en', 'The account couldn’t be created. Try again.'],
  ])(
    'in %s, shows a general message for any other failure, never the raw one',
    async (language, message) => {
      await i18n.changeLanguage(language);
      for (const error of [refused('unexpected_failure'), new Error('boom'), 'boom']) {
        expect(signUpErrorMessage(error)).toBe(message);
      }
    },
  );
});

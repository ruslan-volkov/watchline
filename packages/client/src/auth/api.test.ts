import { AuthRetryableFetchError } from '@supabase/supabase-js';

import { type Client, signUp, createClient } from '@watchline/client';
import { becomeGuest } from './api';
import {
  answerWith,
  memoryStorage,
  type SupabaseReply,
  type SupabaseRequest,
} from '../fakeSupabase';

const client = () =>
  createClient({ url: 'http://127.0.0.1:54321', anonKey: 'anon-key', storage: memoryStorage() });

const newUser = { id: 'new', aud: 'authenticated', app_metadata: {}, user_metadata: {} };

function serveSignUp({ confirmation }: { confirmation: boolean }): SupabaseRequest[] {
  return answerWith(() => ({
    body: confirmation
      ? newUser
      : {
          access_token: 'token',
          refresh_token: 'refresh',
          token_type: 'bearer',
          expires_in: 3600,
          expires_at: Math.floor(Date.now() / 1000) + 3600,
          user: newUser,
        },
  }));
}

const confirmationUrl = 'watchlinedev://confirm';

describe('signUp', () => {
  it('sends the address the confirmation link leads back to', async () => {
    const requests = serveSignUp({ confirmation: true });

    await signUp(client(), 'new@test.local', 'secret', { language: 'fr', confirmationUrl });

    const signUpRequest = requests.find((r) => r.path.startsWith('/auth/v1/signup'));
    expect(new URL(signUpRequest?.path ?? '', 'http://x').searchParams.get('redirect_to')).toBe(
      'watchlinedev://confirm',
    );
  });

  it.each(['fr', 'en'] as const)(
    'sends the new User’s Language (%s) with the account',
    async (language) => {
      const requests = serveSignUp({ confirmation: true });

      await signUp(client(), ' new@test.local ', 'secret', { language, confirmationUrl });

      const signUpRequest = requests.find((r) => r.path.startsWith('/auth/v1/signup'));
      expect(signUpRequest?.body).toMatchObject({
        email: 'new@test.local',
        password: 'secret',
        data: { language },
      });
    },
  );

  it('says the e-mail must be confirmed when the project returns no session', async () => {
    serveSignUp({ confirmation: true });

    await expect(
      signUp(client(), 'new@test.local', 'secret', { language: 'fr', confirmationUrl }),
    ).resolves.toEqual({
      needsConfirmation: true,
    });
  });

  it('says nothing is left to confirm when the project signs the User in at once', async () => {
    serveSignUp({ confirmation: false });

    await expect(
      signUp(client(), 'new@test.local', 'secret', { language: 'fr', confirmationUrl }),
    ).resolves.toEqual({
      needsConfirmation: false,
    });
  });
});

const guestSession = {
  access_token: 'guest-token',
  refresh_token: 'guest-refresh',
  token_type: 'bearer',
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  user: { ...newUser, id: 'guest', is_anonymous: true },
};

function serveGuestSignUp(attach: () => SupabaseReply): SupabaseRequest[] {
  return answerWith((request) => {
    if (request.path.startsWith('/auth/v1/signup')) return { body: guestSession };
    if (request.path.startsWith('/auth/v1/user')) return attach();
    if (request.path.startsWith('/auth/v1/token')) {
      return { body: { ...guestSession, access_token: 'user-token', user: confirmedGuest } };
    }
    throw new Error(`Unexpected request ${request.method} ${request.path}`);
  });
}

const guestAwaitingConfirmation = {
  ...guestSession.user,
  is_anonymous: true,
  new_email: 'guest@test.local',
};
const confirmedGuest = { ...guestSession.user, is_anonymous: false, email: 'guest@test.local' };

async function aGuest() {
  const guest = client();
  await becomeGuest(guest, 'fr');
  return guest;
}

function cannotRefreshTheSession(of: Client) {
  jest.spyOn(of.auth, 'getSession').mockResolvedValue({
    data: { session: null },
    error: new AuthRetryableFetchError('Failed to fetch', 0),
  });
}

describe('signUp, for a Guest', () => {
  it('creates no second account when the Guest’s session cannot be read', async () => {
    const requests = serveGuestSignUp(() => ({ body: guestAwaitingConfirmation }));
    const guest = await aGuest();
    cannotRefreshTheSession(guest);
    const before = requests.length;

    await expect(
      signUp(guest, 'guest@test.local', 'secret', { language: 'fr', confirmationUrl }),
    ).rejects.toThrow('Failed to fetch');
    expect(requests).toHaveLength(before);
  });

  it('attaches the e-mail and password to the Guest’s own account, creating none', async () => {
    const requests = serveGuestSignUp(() => ({ body: guestAwaitingConfirmation }));
    const guest = await aGuest();

    await signUp(guest, ' guest@test.local ', 'secret', { language: 'fr', confirmationUrl });

    const attach = requests.find((r) => r.path.startsWith('/auth/v1/user'));
    expect(attach?.method).toBe('PUT');
    expect(attach?.body).toMatchObject({ email: 'guest@test.local', password: 'secret' });
    expect(new URL(attach?.path ?? '', 'http://x').searchParams.get('redirect_to')).toBe(
      'watchlinedev://confirm',
    );
    expect(requests.filter((r) => r.path.startsWith('/auth/v1/signup'))).toHaveLength(1);
  });

  it('leaves them a Guest, with the same account, until they confirm', async () => {
    serveGuestSignUp(() => ({ body: guestAwaitingConfirmation }));
    const guest = await aGuest();

    await expect(
      signUp(guest, 'guest@test.local', 'secret', { language: 'fr', confirmationUrl }),
    ).resolves.toEqual({ needsConfirmation: true });

    const { data } = await guest.auth.getSession();
    expect(data.session?.user).toMatchObject({ id: 'guest', is_anonymous: true });
  });

  it('refreshes the session when the project confirms at once, so it is a User’s', async () => {
    const requests = serveGuestSignUp(() => ({ body: confirmedGuest }));
    const guest = await aGuest();

    await expect(
      signUp(guest, 'guest@test.local', 'secret', { language: 'fr', confirmationUrl }),
    ).resolves.toEqual({ needsConfirmation: false });

    expect(requests.some((r) => r.path.includes('grant_type=refresh_token'))).toBe(true);
    const { data } = await guest.auth.getSession();
    expect(data.session?.access_token).toBe('user-token');
  });

  it('fails, leaving the Guest as they were, when the e-mail belongs to a User', async () => {
    serveGuestSignUp(() => ({
      status: 422,
      body: {
        code: 422,
        error_code: 'email_exists',
        msg: 'A user with this email address has already been registered',
      },
    }));
    const guest = await aGuest();

    await expect(
      signUp(guest, 'taken@test.local', 'secret', { language: 'fr', confirmationUrl }),
    ).rejects.toMatchObject({ code: 'email_exists' });

    const { data } = await guest.auth.getSession();
    expect(data.session?.user).toMatchObject({ id: 'guest', is_anonymous: true });
  });
});

describe('becomeGuest', () => {
  it('signs someone with no session in as a Guest, in the Language the page speaks', async () => {
    const requests = answerWith(() => ({ body: guestSession }));
    const signedOut = client();

    await becomeGuest(signedOut, 'fr');

    const signUpRequest = requests.find((r) => r.path.startsWith('/auth/v1/signup'));
    expect(signUpRequest?.body).toMatchObject({ data: { language: 'fr' } });
    expect(signUpRequest?.body).not.toHaveProperty('email');
    const { data } = await signedOut.auth.getSession();
    expect(data.session?.user.id).toBe('guest');
  });

  it('leaves a session already there alone, so a Guest is created only once', async () => {
    const requests = answerWith(() => ({ body: guestSession }));
    const signedIn = client();
    await becomeGuest(signedIn, 'en');

    await becomeGuest(signedIn, 'en');

    expect(requests.filter((r) => r.path.startsWith('/auth/v1/signup'))).toHaveLength(1);
  });

  it('creates no Guest over a session that cannot be read', async () => {
    const requests = answerWith(() => ({ body: guestSession }));
    const signedIn = client();
    cannotRefreshTheSession(signedIn);

    await expect(becomeGuest(signedIn, 'en')).rejects.toThrow('Failed to fetch');
    expect(requests).toEqual([]);
  });

  it('creates one Guest for two first writes at once', async () => {
    const requests = answerWith(() => ({ body: guestSession }));
    const signedOut = client();

    await Promise.all([becomeGuest(signedOut, 'en'), becomeGuest(signedOut, 'en')]);

    expect(requests.filter((r) => r.path.startsWith('/auth/v1/signup'))).toHaveLength(1);
  });

  it('tries again after a refusal', async () => {
    let refuse = true;
    const requests = answerWith(() =>
      refuse
        ? { status: 429, body: { code: 429, error_code: 'over_request_rate_limit', msg: 'No' } }
        : { body: guestSession },
    );
    const signedOut = client();
    await expect(becomeGuest(signedOut, 'en')).rejects.toThrow('No');
    refuse = false;

    await becomeGuest(signedOut, 'en');

    expect(requests.filter((r) => r.path.startsWith('/auth/v1/signup'))).toHaveLength(2);
  });

  it('fails when the project refuses another Guest', async () => {
    answerWith(() => ({
      status: 429,
      body: { code: 429, error_code: 'over_request_rate_limit', msg: 'Request rate limit reached' },
    }));
    const signedOut = client();

    await expect(becomeGuest(signedOut, 'en')).rejects.toThrow('Request rate limit reached');
    const { data } = await signedOut.auth.getSession();
    expect(data.session).toBeNull();
  });
});

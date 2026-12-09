import { signUp } from './api';
import { createClient } from '../createClient';
import { answerWith, memoryStorage, type SupabaseRequest } from '../fakeSupabase';

const client = () =>
  createClient({ url: 'http://127.0.0.1:54321', anonKey: 'anon-key', storage: memoryStorage() });

const newUser = { id: 'new', aud: 'authenticated', app_metadata: {}, user_metadata: {} };

/** Answers a sign-up like a project that does, or doesn't, ask for e-mail confirmation. */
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

describe('signUp', () => {
  it.each(['fr', 'en'] as const)(
    'sends the new User’s Language (%s) with the account',
    async (language) => {
      const requests = serveSignUp({ confirmation: true });

      await signUp(client(), ' new@test.local ', 'secret', language);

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

    await expect(signUp(client(), 'new@test.local', 'secret', 'fr')).resolves.toEqual({
      needsConfirmation: true,
    });
  });

  it('says nothing is left to confirm when the project signs the User in at once', async () => {
    serveSignUp({ confirmation: false });

    await expect(signUp(client(), 'new@test.local', 'secret', 'fr')).resolves.toEqual({
      needsConfirmation: false,
    });
  });
});

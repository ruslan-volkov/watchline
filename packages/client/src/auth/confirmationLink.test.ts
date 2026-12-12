import { createClient } from '../createClient';
import { answerWith, memoryStorage, type SupabaseReply } from '../fakeSupabase';
import { signInFromLink } from './confirmationLink';

const client = () =>
  createClient({ url: 'http://127.0.0.1:54321', anonKey: 'anon-key', storage: memoryStorage() });

const confirmedUser = {
  id: 'confirmed',
  aud: 'authenticated',
  app_metadata: {},
  user_metadata: {},
  email: 'new@test.local',
};

/** An access token as the project signs one, unexpired; its signature is never checked here. */
function accessToken(): string {
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const exp = Math.floor(Date.now() / 1000) + 3600;
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: 'confirmed', exp })}.c2lnbmF0dXJl`;
}

/** Answers the auth endpoints a link sign-in calls, as a project that accepts the link. */
function serveProject(reply: SupabaseReply = { body: confirmedUser }) {
  return answerWith((request) => {
    if (request.path.startsWith('/auth/v1/user')) return reply;
    if (request.path.startsWith('/auth/v1/token')) {
      return reply.status
        ? reply
        : {
            body: {
              access_token: accessToken(),
              refresh_token: 'refresh',
              token_type: 'bearer',
              expires_in: 3600,
              user: confirmedUser,
            },
          };
    }
    return { status: 404, body: {} };
  });
}

async function signedInUserId(signedIn: ReturnType<typeof client>) {
  const { data } = await signedIn.auth.getSession();
  return data.session?.user.id ?? null;
}

describe('signInFromLink', () => {
  it('signs the User in from the tokens a confirmation link carries', async () => {
    serveProject();
    const confirming = client();

    await signInFromLink(
      confirming,
      `watchlinedev://confirm#access_token=${accessToken()}&refresh_token=refresh&expires_in=3600&token_type=bearer&type=signup`,
    );

    expect(await signedInUserId(confirming)).toBe('confirmed');
  });

  it.each([
    'watchlinedev://confirm#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired',
    'watchlinedev://confirm?error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired',
  ])('refuses a link the project turned down, without signing in: %s', async (url) => {
    const requests = serveProject();
    const confirming = client();

    await expect(signInFromLink(confirming, url)).rejects.toThrow(
      'Email link is invalid or has expired',
    );

    expect(requests).toEqual([]);
    expect(await signedInUserId(confirming)).toBeNull();
  });

  it('signs the User in from the code a confirmation link carries', async () => {
    const requests = serveProject();
    const confirming = client();

    await signInFromLink(confirming, 'watchlinedev://confirm?code=the-code');

    const exchange = requests.find((r) => r.path.startsWith('/auth/v1/token?grant_type=pkce'));
    expect(exchange?.body).toMatchObject({ auth_code: 'the-code' });
    expect(await signedInUserId(confirming)).toBe('confirmed');
  });

  it.each(['watchlinedev://confirm', 'watchlinedev://confirm#refresh_token=refresh'])(
    'refuses a link that carries no way to sign in: %s',
    async (url) => {
      const requests = serveProject();
      const confirming = client();

      await expect(signInFromLink(confirming, url)).rejects.toThrow();

      expect(requests).toEqual([]);
      expect(await signedInUserId(confirming)).toBeNull();
    },
  );

  it('refuses tokens the project no longer accepts', async () => {
    serveProject({ status: 403, body: { code: 'bad_jwt', msg: 'invalid JWT' } });
    const confirming = client();

    await expect(
      signInFromLink(
        confirming,
        `watchlinedev://confirm#access_token=${accessToken()}&refresh_token=refresh`,
      ),
    ).rejects.toThrow();

    expect(await signedInUserId(confirming)).toBeNull();
  });

  it('refuses a code the project no longer accepts, as one already used', async () => {
    serveProject({ status: 403, body: { error_code: 'flow_state_not_found', msg: 'used' } });
    const confirming = client();

    await expect(
      signInFromLink(confirming, 'watchlinedev://confirm?code=used-code'),
    ).rejects.toThrow();

    expect(await signedInUserId(confirming)).toBeNull();
  });
});

import { fakeFetch, jsonReply, stalled, stalledBody } from '../_shared/fakeFetch';
import type { InactivityWarning } from './inactiveUsers';
import { SCALEWAY_EMAILS_URL, scalewayEmail, scalewayEmailFromEnv, warningEmail } from './warning';

const warning = (language: 'fr' | 'en'): InactivityWarning => ({
  userId: 'ines',
  email: 'ines@test.local',
  language,
  eraseOn: '2029-07-01',
});

const accepted = () =>
  jsonReply({ emails: [{ id: 'e-1', rcpt_to: 'ines@test.local', status: 'new' }] });

describe('the warning email', () => {
  it('says in English that the account will be erased, when, and that signing in keeps it', () => {
    const email = warningEmail(warning('en'));

    expect(email.subject).toBe('Your Ostensibly account will be deleted on 1 July 2029');
    expect(email.text).toContain('on 1 July 2029');
    expect(email.text).toContain('open Ostensibly and sign in');
    expect(email.text).toContain('If you are already signed in, sign out and sign in again.');
    expect(email.html).toContain('on 1 July 2029');
  });

  it('says it in French to a User whose Language is French', () => {
    const email = warningEmail(warning('fr'));

    expect(email.subject).toBe('Ton compte Ostensibly sera supprimé le 1 juillet 2029');
    expect(email.text).toContain('le 1 juillet 2029');
    expect(email.text).toContain('ouvre Ostensibly et connecte-toi');
    expect(email.text).toContain('Si tu es déjà connecté, déconnecte-toi puis reconnecte-toi.');
  });

  it('links the privacy policy in the User’s Language', () => {
    expect(warningEmail(warning('fr')).text).toContain('https://ostensibly.app/privacy?lang=fr');
    expect(warningEmail(warning('en')).html).toContain('https://ostensibly.app/privacy?lang=en');
  });
});

describe('sending it through Scaleway', () => {
  it('posts it to the Paris region, from noreply@ostensibly.app, with the sending key', async () => {
    const { fetch, requests } = fakeFetch(accepted);
    const send = scalewayEmail({ secretKey: 'scw-secret', projectId: 'project-1', fetch });

    await send(warning('en'));

    expect(requests).toHaveLength(1);
    const [request] = requests;
    expect(request.url.toString()).toBe(SCALEWAY_EMAILS_URL);
    expect(SCALEWAY_EMAILS_URL).toBe(
      'https://api.scaleway.com/transactional-email/v1alpha1/regions/fr-par/emails',
    );
    expect(request.method).toBe('POST');
    expect(request.headers.get('X-Auth-Token')).toBe('scw-secret');
    expect(request.body).toMatchObject({
      from: { email: 'noreply@ostensibly.app', name: 'Ostensibly' },
      to: [{ email: 'ines@test.local' }],
      subject: 'Your Ostensibly account will be deleted on 1 July 2029',
      project_id: 'project-1',
    });
  });

  it('fails when Scaleway refuses the email, so no warning is recorded', async () => {
    const { fetch } = fakeFetch(() => jsonReply({ message: 'quota exceeded' }, { status: 429 }));
    const send = scalewayEmail({ secretKey: 'scw-secret', projectId: 'project-1', fetch });

    await expect(send(warning('en'))).rejects.toThrow('Scaleway answered 429');
  });

  it('gives up on a Scaleway that does not answer', async () => {
    const { fetch } = fakeFetch(stalled);
    const send = scalewayEmail({ secretKey: 's', projectId: 'p', fetch, timeoutMs: 1 });

    await expect(send(warning('en'))).rejects.toThrow();
  });

  it('gives up on a Scaleway that stalls after its headers', async () => {
    const { fetch } = fakeFetch(stalledBody);
    const send = scalewayEmail({ secretKey: 's', projectId: 'p', fetch, timeoutMs: 1 });

    await expect(send(warning('en'))).rejects.toThrow();
  });

  it('is missing without its key or its project', () => {
    expect(scalewayEmailFromEnv(() => undefined)).toBeNull();
    expect(
      scalewayEmailFromEnv((name) => (name === 'SCALEWAY_EMAIL_SECRET_KEY' ? 'k' : undefined)),
    ).toBeNull();
  });
});

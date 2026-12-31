import { denoEnv, type EnvReader } from '../_shared/env.ts';
import type { Language } from '../_shared/notify.ts';
import type { InactivityWarning, SendWarning } from './inactiveUsers.ts';

export const SCALEWAY_EMAILS_URL =
  'https://api.scaleway.com/transactional-email/v1alpha1/regions/fr-par/emails';
const SENDER = { email: 'noreply@ostensibly.app', name: 'Ostensibly' };
const SCALEWAY_TIMEOUT_MS = 10_000;

interface Email {
  subject: string;
  text: string;
  html: string;
}

interface Wording {
  locale: string;
  subject(date: string): string;
  paragraphs(date: string): string[];
  policy: string;
  policyLine(url: string): string;
}

const WORDING: Record<Language, Wording> = {
  fr: {
    locale: 'fr-FR',
    subject: (date) => `Ton compte Ostensibly sera supprimé le ${date}`,
    paragraphs: (date) => [
      'Bonjour,',
      'Tu n’as pas utilisé Ostensibly depuis presque 3 ans. Comme le dit sa politique de confidentialité, un compte inutilisé pendant 3 ans est supprimé.',
      `Le tien sera supprimé le ${date}, avec tes listes, tes notes, tes amis, tes recommandations, ta photo et tes avis. Tu ne pourras pas les récupérer.`,
      'Pour le garder, ouvre Ostensibly et connecte-toi avant cette date. Si tu es déjà connecté, déconnecte-toi puis reconnecte-toi.',
      'Si tu n’en as plus besoin, il n’y a rien à faire.',
    ],
    policy: 'Politique de confidentialité',
    policyLine: (url) => `Politique de confidentialité : ${url}`,
  },
  en: {
    locale: 'en-GB',
    subject: (date) => `Your Ostensibly account will be deleted on ${date}`,
    paragraphs: (date) => [
      'Hello,',
      'You haven’t used Ostensibly for almost 3 years. As its privacy policy says, an account unused for 3 years is deleted.',
      `Yours will be deleted on ${date}, with your lists, notes, friends, recommendations, photo and Feedback. You won’t be able to get them back.`,
      'To keep it, open Ostensibly and sign in before then. If you are already signed in, sign out and sign in again.',
      'If you no longer need it, there is nothing to do.',
    ],
    policy: 'Privacy policy',
    policyLine: (url) => `Privacy policy: ${url}`,
  },
};

const policyUrl = (language: Language) => `https://ostensibly.app/privacy?lang=${language}`;

function dayIn(locale: string, isoDate: string): string {
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${isoDate}T00:00:00Z`));
}

export function warningEmail({ language, eraseOn }: InactivityWarning): Email {
  const wording = WORDING[language];
  const date = dayIn(wording.locale, eraseOn);
  const paragraphs = wording.paragraphs(date);
  const url = policyUrl(language);
  return {
    subject: wording.subject(date),
    text: [...paragraphs, wording.policyLine(url)].join('\n\n'),
    html: [
      ...paragraphs.map((p) => `<p>${p}</p>`),
      `<p><a href="${url}">${wording.policy}</a></p>`,
    ].join('\n'),
  };
}

export function scalewayEmail({
  secretKey,
  projectId,
  fetch: doFetch = fetch,
  timeoutMs = SCALEWAY_TIMEOUT_MS,
}: {
  secretKey: string;
  projectId: string;
  fetch?: typeof fetch;
  timeoutMs?: number;
}): SendWarning {
  return async (warning) => {
    const signal = AbortSignal.timeout(timeoutMs);
    const response = await doFetch(SCALEWAY_EMAILS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Auth-Token': secretKey },
      body: JSON.stringify({
        from: SENDER,
        to: [{ email: warning.email }],
        ...warningEmail(warning),
        project_id: projectId,
      }),
      signal,
    });
    await response.text();
    if (!response.ok) throw new Error(`Scaleway answered ${response.status} to the warning email`);
  };
}

export function scalewayEmailFromEnv(read: EnvReader = denoEnv): SendWarning | null {
  const secretKey = read('SCALEWAY_EMAIL_SECRET_KEY');
  const projectId = read('SCALEWAY_PROJECT_ID');
  return secretKey && projectId ? scalewayEmail({ secretKey, projectId }) : null;
}

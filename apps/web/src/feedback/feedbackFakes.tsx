import type { ReactNode } from 'react';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';

import {
  type Client,
  ClientProvider,
  createClient,
  type FeedbackSession,
  type MediaProvider,
  signIn,
} from '@watchline/client';
import { fakeFetch, jsonReply } from '@watchline/functions/_shared/fakeFetch';
import { i18n } from '../i18n/i18n';
import { browserStorage } from '../lib/browserStorage';
import { toasts } from '../toast/appToasts';

export const USER: FeedbackSession = { user: { id: 'u1', email: 'ana@example.com' } };
export const GUEST: FeedbackSession = { user: { id: 'guest', is_anonymous: true } };

export type Answer = 'ok' | 'limit' | 'offline' | 'hang';

const realFetch = global.fetch;
const clients: Client[] = [];

const signedIn = ({ user }: FeedbackSession) => ({
  access_token: `token-${user.id}`,
  refresh_token: `refresh-${user.id}`,
  token_type: 'bearer',
  expires_in: 3600,
  user: { aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '', ...user },
});

export async function fakeFeedbackSupabase(session: FeedbackSession | null) {
  const calls: string[] = [];
  const sent: unknown[] = [];
  const answers: Answer[] = [];
  let release = () => {};
  const { fetch } = fakeFetch(async ({ url, method, body }) => {
    switch (`${method} ${url.pathname}`) {
      case 'POST /auth/v1/token':
        return jsonReply(session && signedIn(session));
      case 'POST /auth/v1/signup':
        calls.push('guest');
        return jsonReply(signedIn(GUEST));
      case 'POST /rest/v1/rpc/send_feedback': {
        calls.push('send_feedback');
        const answer = answers.shift() ?? 'ok';
        if (answer === 'hang') await new Promise<void>((resolve) => (release = resolve));
        if (answer === 'limit') {
          // biome-ignore lint/plugin/no-hard-coded-text: a faked Supabase error, never shown
          return jsonReply({ code: 'WL429', message: 'limit' }, { status: 400 });
        }
        if (answer === 'offline') throw new TypeError('Failed to fetch');
        sent.push(body);
        return new Response(null, { status: 204 });
      }
      default:
        throw new Error(`Unexpected request ${method} ${url.pathname}`);
    }
  });
  global.fetch = fetch;
  const client = createClient({
    storage: browserStorage,
    url: 'http://localhost',
    anonKey: 'anon-key',
  });
  clients.push(client);
  if (session) await signIn(client, 'ana@example.com', 'password');
  return {
    client,
    calls,
    sent,
    answer: (...next: Answer[]) => answers.push(...next),
    release: () => release(),
  };
}

const mounted: { root: Root; container: HTMLElement }[] = [];

export async function mountWithClient(
  client: Client,
  page: ReactNode,
  whileMounting?: () => Promise<unknown>,
) {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  mounted.push({ root, container });
  await act(async () => {
    root.render(
      <I18nextProvider i18n={i18n}>
        <ClientProvider
          client={client}
          supabaseUrl="http://localhost"
          catalogue={{} as MediaProvider}
          track={() => undefined}
          session={null}
          language="en"
          welcomesGuests
        >
          {page}
        </ClientProvider>
      </I18nextProvider>,
    );
    await whileMounting?.();
  });
  return container;
}

export async function unmountAll() {
  for (const { root, container } of mounted.splice(0)) {
    await act(async () => root.unmount());
    container.remove();
  }
  for (const toast of toasts.getState()) toasts.dismiss(toast.id);
  for (const client of clients.splice(0)) client.auth.stopAutoRefresh();
  localStorage.clear();
  global.fetch = realFetch;
  await i18n.changeLanguage('en');
}

export function feedbackQueries(container: HTMLElement) {
  const button = (name: string) =>
    [...container.querySelectorAll('button')].find((found) => found.textContent === name) ?? null;
  const labelled = <T extends HTMLElement>(name: string) => {
    const label = [...container.querySelectorAll('label')].find((found) =>
      found.textContent?.startsWith(name),
    );
    return (label?.control ?? null) as T | null;
  };
  const fill = (name: string, value: string) =>
    act(async () => {
      const field = labelled<HTMLInputElement | HTMLTextAreaElement>(name);
      if (!field) return;
      const prototype = Object.getPrototypeOf(field);
      Object.getOwnPropertyDescriptor(prototype, 'value')?.set?.call(field, value);
      field.dispatchEvent(new Event('input', { bubbles: true }));
    });
  return {
    button,
    labelled,
    click: (name: string) => act(async () => button(name)?.click()),
    pick: (kind: 'A problem' | 'An idea') =>
      act(async () => labelled<HTMLInputElement>(kind)?.click()),
    write: (value: string) => fill('Your message', value),
    typeEmail: (value: string) => fill('Email (optional)', value),
  };
}

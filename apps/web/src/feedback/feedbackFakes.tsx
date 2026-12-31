import type { ReactNode } from 'react';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';

import {
  type Client,
  ClientProvider,
  type FeedbackSession,
  type MediaProvider,
} from '@watchline/client';
import { i18n } from '../i18n/i18n';
import { toasts } from '../toast/appToasts';

export const USER: FeedbackSession = { user: { id: 'u1', email: 'ana@example.com' } };
export const GUEST: FeedbackSession = { user: { id: 'guest', is_anonymous: true } };

export type Answer = 'ok' | 'limit' | 'offline' | 'hang';

export function fakeFeedbackSupabase(session: FeedbackSession | null) {
  const calls: string[] = [];
  const sent: Record<string, unknown>[] = [];
  const answers: Answer[] = [];
  let release = () => {};
  let current = session;
  const client = {
    auth: {
      getSession: async () => ({ data: { session: current }, error: null }),
      signInAnonymously: async () => {
        calls.push('guest');
        current = GUEST;
        return { data: { session: current }, error: null };
      },
    },
    rpc: async (fn: string, args: Record<string, unknown>) => {
      calls.push(fn);
      const answer = answers.shift() ?? 'ok';
      if (answer === 'hang') await new Promise<void>((resolve) => (release = resolve));
      // biome-ignore lint/plugin/no-hard-coded-text: a faked Supabase error, never shown
      if (answer === 'limit') return { data: null, error: { code: 'WL429', message: 'limit' } };
      // biome-ignore lint/plugin/no-hard-coded-text: a faked Supabase error, never shown
      if (answer === 'offline') return { data: null, error: { code: '', message: 'offline' } };
      sent.push(args);
      return { data: null, error: null };
    },
  };
  return {
    client: client as unknown as Client,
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

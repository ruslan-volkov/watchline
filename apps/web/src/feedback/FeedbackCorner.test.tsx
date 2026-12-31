/** @jest-environment jsdom */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';

import {
  type Client,
  ClientProvider,
  createClient,
  type FeedbackContext,
  type FeedbackSession,
  type MediaProvider,
  signIn,
} from '@watchline/client';
import { fakeFetch, jsonReply } from '@watchline/functions/_shared/fakeFetch';
import { i18n } from '../i18n/i18n';
import { browserStorage } from '../lib/browserStorage';
import { useMenu } from '../lib/useMenu';
import { Toaster } from '../toast/Toaster';
import { toasts } from '../toast/appToasts';
import { FeedbackCorner } from './FeedbackCorner';

const CONTEXT: FeedbackContext = {
  app: 'web',
  appVersion: '4ea48c4b1f0e',
  os: 'Firefox',
  osVersion: '134',
  screen: '/media/:type/:tmdbId',
  appEnv: 'production',
};

const USER: FeedbackSession = { user: { id: 'u1', email: 'ana@example.com' } };
const GUEST: FeedbackSession = { user: { id: 'guest', is_anonymous: true } };

type Answer = 'ok' | 'limit' | 'offline' | 'hang';

const realFetch = global.fetch;
const clients: Client[] = [];

const signedIn = ({ user }: FeedbackSession) => ({
  access_token: `token-${user.id}`,
  refresh_token: `refresh-${user.id}`,
  token_type: 'bearer',
  expires_in: 3600,
  user: { aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '', ...user },
});

async function fakeSupabase(session: FeedbackSession | null) {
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

function PageMenu() {
  const { open, menu, panelId, toggle } = useMenu();
  return (
    <div ref={menu}>
      <button
        type="button"
        aria-label="Page menu"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={toggle}
      />
      {open ? <button type="button" id={panelId} aria-label="Menu items" /> : null}
    </div>
  );
}

const mounted: { root: Root; container: HTMLElement }[] = [];

beforeEach(() => jest.useFakeTimers());
afterEach(async () => {
  for (const { root, container } of mounted.splice(0)) {
    await act(async () => root.unmount());
    container.remove();
  }
  for (const toast of toasts.getState()) toasts.dismiss(toast.id);
  for (const client of clients.splice(0)) client.auth.stopAutoRefresh();
  localStorage.clear();
  global.fetch = realFetch;
  jest.useRealTimers();
  await i18n.changeLanguage('en');
});

async function renderCorner(session: FeedbackSession | null) {
  const supabase = await fakeSupabase(session);
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  mounted.push({ root, container });
  await act(async () =>
    root.render(
      <I18nextProvider i18n={i18n}>
        <ClientProvider
          client={supabase.client}
          supabaseUrl="http://localhost"
          catalogue={{} as MediaProvider}
          track={() => undefined}
          session={null}
          language="en"
          welcomesGuests
        >
          <main>
            <button type="button" aria-label="On the page" />
            <PageMenu />
            <button type="button" aria-label="Open section" aria-expanded="true" />
          </main>
          <FeedbackCorner session={session} context={CONTEXT} />
          <Toaster />
        </ClientProvider>
      </I18nextProvider>,
    ),
  );

  const query = <T extends Element>(selector: string) => container.querySelector<T>(selector);
  const button = (name: string) =>
    [...container.querySelectorAll('button')].find((found) => found.textContent === name) ?? null;
  const labelled = <T extends HTMLElement>(name: string) => {
    const label = [...container.querySelectorAll('label')].find((found) =>
      found.textContent?.startsWith(name),
    );
    if (!label) return null;
    return (label.control ?? null) as T | null;
  };
  const panel = () => query<HTMLElement>('[role="dialog"]');
  const message = () => labelled<HTMLTextAreaElement>('Your message');
  const describedBy = (element: Element | null) =>
    (element?.getAttribute('aria-describedby') ?? '')
      .split(' ')
      .map((id) => document.getElementById(id)?.textContent)
      .filter(Boolean);

  const setValue = (element: HTMLInputElement | HTMLTextAreaElement, value: string) => {
    const prototype = Object.getPrototypeOf(element);
    Object.getOwnPropertyDescriptor(prototype, 'value')?.set?.call(element, value);
    element.dispatchEvent(new Event('input', { bubbles: true }));
  };

  return {
    ...supabase,
    container,
    panel,
    message,
    labelled,
    describedBy,
    corner: () => button('Send feedback'),
    button,
    text: () => panel()?.textContent ?? '',
    alerts: () =>
      [...container.querySelectorAll('[role="alert"]')].map((alert) => alert.textContent),
    open: () => act(async () => button('Send feedback')?.click()),
    click: (name: string) => act(async () => button(name)?.click()),
    pick: (kind: 'A problem' | 'An idea') =>
      act(async () => labelled<HTMLInputElement>(kind)?.click()),
    write: (value: string) =>
      act(async () => {
        const field = message();
        if (field) setValue(field, value);
      }),
    typeEmail: (value: string) =>
      act(async () => {
        const field = labelled<HTMLInputElement>('Email (optional)');
        if (field) setValue(field, value);
      }),
    press: (key: string) =>
      act(async () => {
        (document.activeElement ?? document.body).dispatchEvent(
          new KeyboardEvent('keydown', { key, bubbles: true }),
        );
      }),
    toastClasses: () => (query<HTMLElement>('[role="status"]')?.className ?? '').split(/\s+/),
    send: () => act(async () => button('Send')?.click()),
  };
}

describe('the Send feedback corner of the main pages', () => {
  it.each([
    ['a visitor', null],
    ['a Guest', GUEST],
    ['a User', USER],
  ])('offers the button to %s, with the panel closed', async (_who, session) => {
    const corner = await renderCorner(session);

    expect(corner.corner()).not.toBeNull();
    expect(corner.corner()?.getAttribute('aria-expanded')).toBe('false');
    expect(corner.panel()).toBeNull();
  });

  it('opens a panel that leaves the page usable, with the message focused and nothing chosen', async () => {
    const corner = await renderCorner(USER);

    await corner.open();

    const panel = corner.panel();
    expect(panel?.getAttribute('aria-modal')).toBeNull();
    expect(corner.corner()?.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(corner.message());
    expect(corner.message()?.placeholder).toBe('Tell us everything');
    expect(corner.labelled<HTMLInputElement>('A problem')?.checked).toBe(false);
    expect(corner.labelled<HTMLInputElement>('An idea')?.checked).toBe(false);
    expect(corner.text()).toContain('0 / 2000');
    expect(corner.text()).toContain('It is not anonymous.');
    expect(panel?.querySelector('a')?.getAttribute('href')).toBe('/privacy');

    await act(async () =>
      corner.container.querySelector<HTMLButtonElement>('[aria-label="On the page"]')?.click(),
    );
    expect(corner.panel()).not.toBeNull();
  });

  it('counts the message as it will be stored, without the spaces around it', async () => {
    const corner = await renderCorner(USER);
    await corner.open();

    await corner.write('  🎬 é\n\n');

    expect(corner.text()).toContain('3 / 2000');
  });

  it('lays the fields out message first, then the kind, the reply and the context line', async () => {
    const corner = await renderCorner(USER);
    await corner.open();

    const order = [
      'Your message',
      'A problem',
      'An idea',
      'You can reply to me by email',
      'Sent with',
    ];
    const positions = order.map((text) => corner.text().indexOf(text));

    expect(positions.every((position) => position >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  });

  it('names the problem or idea choice as a group', async () => {
    const corner = await renderCorner(USER);
    await corner.open();

    const group = corner.labelled<HTMLInputElement>('A problem')?.closest('fieldset');
    expect(group?.querySelector('legend')?.textContent).toBe('What is it?');
  });

  it('follows the kind in the message placeholder', async () => {
    const corner = await renderCorner(USER);
    await corner.open();

    await corner.pick('A problem');
    expect(corner.message()?.placeholder).toBe('What happened? What did you expect?');

    await corner.pick('An idea');
    expect(corner.message()?.placeholder).toBe('What would you like to be able to do?');
  });

  it.each([
    ['Escape', (corner: Awaited<ReturnType<typeof renderCorner>>) => corner.press('Escape')],
    ['Close', (corner: Awaited<ReturnType<typeof renderCorner>>) => corner.click('Close')],
  ])('closes with %s, gives focus back to the button and keeps the draft', async (_how, close) => {
    const corner = await renderCorner(USER);
    await corner.open();
    await corner.pick('An idea');
    await corner.write('Sort by date');

    await close(corner);

    expect(corner.panel()).toBeNull();
    expect(document.activeElement).toBe(corner.corner());
    await corner.open();
    expect(corner.message()?.value).toBe('Sort by date');
    expect(corner.labelled<HTMLInputElement>('An idea')?.checked).toBe(true);
  });

  it('closes on Escape pressed with the focus on the page', async () => {
    const corner = await renderCorner(USER);
    await corner.open();
    const onThePage = corner.container.querySelector<HTMLButtonElement>(
      '[aria-label="On the page"]',
    );
    await act(async () => onThePage?.focus());

    await corner.press('Escape');

    expect(corner.panel()).toBeNull();
    expect(document.activeElement).toBe(corner.corner());
  });

  it('leaves the panel open when Escape is for a dialog open on the page', async () => {
    const corner = await renderCorner(USER);
    await corner.open();
    const dialog = document.createElement('dialog');
    dialog.setAttribute('open', '');
    dialog.append(document.createElement('button'));
    document.body.append(dialog);
    await act(async () => dialog.querySelector('button')?.focus());

    await corner.press('Escape');
    dialog.remove();

    expect(corner.panel()).not.toBeNull();
  });

  it('leaves the panel open when Escape is for a menu open on the page', async () => {
    const corner = await renderCorner(USER);
    await corner.open();
    const menuButton = corner.container.querySelector<HTMLButtonElement>(
      '[aria-label="Page menu"]',
    );
    await act(async () => menuButton?.click());
    await act(async () => menuButton?.focus());

    await corner.press('Escape');

    expect(corner.panel()).not.toBeNull();
    expect(corner.container.querySelector('[aria-label="Menu items"]')).toBeNull();
  });

  it('keeps toasts at the top on a narrow screen and centred above the button on a wide one', async () => {
    const corner = await renderCorner(USER);

    expect(corner.toastClasses()).toEqual(
      expect.arrayContaining(['top-0', 'sm:top-auto', 'sm:bottom-[3.5rem]']),
    );
    expect(corner.toastClasses()).not.toContain('sm:pr-[24rem]');
  });

  it('moves toasts clear of the panel on a wide screen only while it is open', async () => {
    const corner = await renderCorner(USER);

    await corner.open();
    expect(corner.toastClasses()).toContain('sm:pr-[24rem]');

    await corner.click('Close');
    expect(corner.toastClasses()).not.toContain('sm:pr-[24rem]');
  });

  it('shows a User an unticked reply checkbox with their account email', async () => {
    const corner = await renderCorner(USER);
    await corner.open();

    const reply = corner.labelled<HTMLInputElement>('You can reply to me by email');
    expect(reply?.type).toBe('checkbox');
    expect(reply?.checked).toBe(false);
    expect(corner.text()).toContain('ana@example.com');
    expect(corner.labelled('Email (optional)')).toBeNull();
    expect(corner.text()).not.toContain('sent as a guest');
  });

  it('shows a Guest the optional email field with its hint, and no guest notice', async () => {
    const corner = await renderCorner(GUEST);
    await corner.open();

    const email = corner.labelled<HTMLInputElement>('Email (optional)');
    expect(email?.type).toBe('email');
    expect(corner.describedBy(email)).toEqual(['Only used to reply to this message.']);
    expect(corner.labelled('You can reply to me by email')).toBeNull();
    expect(corner.text()).not.toContain('sent as a guest');
  });

  it('tells a visitor their feedback will be sent as a guest', async () => {
    const corner = await renderCorner(null);
    await corner.open();

    expect(corner.labelled('Email (optional)')).not.toBeNull();
    expect(corner.text()).toContain('Your feedback will be sent as a guest.');
  });

  it('says in the form what is missing when Send is pressed, and sends nothing', async () => {
    const corner = await renderCorner(null);
    await corner.open();
    expect(corner.alerts()).toEqual([]);

    await corner.send();

    expect(corner.message()?.getAttribute('aria-invalid')).toBe('true');
    expect(corner.describedBy(corner.message())).toContain('Write a message.');
    expect(corner.text()).toContain('Choose a problem or an idea.');
    for (const kind of ['A problem', 'An idea']) {
      const radio = corner.labelled<HTMLInputElement>(kind);
      expect(radio?.getAttribute('aria-invalid')).toBe('true');
      expect(corner.describedBy(radio)).toEqual(['Choose a problem or an idea.']);
    }
    expect(document.activeElement).toBe(corner.message());
    expect(corner.calls).toEqual([]);
  });

  it('catches a mistyped email', async () => {
    const corner = await renderCorner(GUEST);
    await corner.open();
    await corner.pick('A problem');
    await corner.write('The Home row is empty');
    await corner.typeEmail('ana@example');

    await corner.send();

    const email = corner.labelled<HTMLInputElement>('Email (optional)');
    expect(email?.getAttribute('aria-invalid')).toBe('true');
    expect(corner.describedBy(email)).toContain("This address doesn't look valid.");
    expect(corner.calls).toEqual([]);
  });

  it('creates no Guest while a visitor opens and types, then one on Send, and thanks them', async () => {
    const corner = await renderCorner(null);
    await corner.open();
    await corner.pick('A problem');
    await corner.write('The Home row is empty');
    expect(corner.calls).toEqual([]);

    await corner.send();

    expect(corner.calls).toEqual(['guest', 'send_feedback']);
    expect(corner.sent[0]).toMatchObject({
      p_kind: 'problem',
      p_message: 'The Home row is empty',
      p_app: 'web',
      p_screen: '/media/:type/:tmdbId',
      p_language: 'en',
    });
    expect(corner.panel()).toBeNull();
    expect(document.activeElement).toBe(corner.corner());
    expect(toasts.getState().map((toast) => toast.message)).toEqual(['shared:feedback.thanks']);

    await corner.open();
    expect(corner.message()?.value).toBe('');
  });

  it('reads Sending… and cannot be pressed again while sending', async () => {
    const corner = await renderCorner(USER);
    await corner.open();
    await corner.pick('An idea');
    await corner.write('Sort by date');
    corner.answer('hang');

    await corner.send();

    const sending = corner.button('Sending…');
    expect(sending?.disabled).toBe(true);
    await act(async () => corner.release());
    expect(corner.panel()).toBeNull();
  });

  it.each([
    ['offline', "It couldn't be sent. Your message is still here: try again."],
    ['limit', 'No more feedback can be sent right now. Try again tomorrow.'],
  ] as const)('keeps the draft and says why when sending fails (%s)', async (answer, said) => {
    const corner = await renderCorner(USER);
    await corner.open();
    await corner.pick('An idea');
    await corner.write('Sort by date');
    corner.answer(answer);

    await corner.send();

    expect(corner.panel()).not.toBeNull();
    expect(corner.alerts()).toEqual([said]);
    expect(corner.message()?.value).toBe('Sort by date');
    expect(toasts.getState()).toEqual([]);
  });

  it('speaks French', async () => {
    await i18n.changeLanguage('fr');
    const corner = await renderCorner(null);

    expect(corner.button('Donner mon avis')).not.toBeNull();
    await act(async () => corner.button('Donner mon avis')?.click());
    expect(corner.text()).toContain("Ton avis sera envoyé en tant qu'invité.");
    expect(corner.button('Envoyer')).not.toBeNull();
    expect(corner.button('Fermer')).not.toBeNull();
  });
});

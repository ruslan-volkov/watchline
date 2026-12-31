/** @jest-environment jsdom */
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';

import {
  type Client,
  ClientProvider,
  type FeedbackSession,
  type MediaProvider,
  useAuth,
} from '@watchline/client';
import { i18n } from '../i18n/i18n';
import { toasts } from '../toast/appToasts';
import { reportRenderErrors } from './renderErrors';

jest.mock('@watchline/client', () => ({
  ...jest.requireActual('@watchline/client'),
  useAuth: jest.fn(),
}));

const BUILD = { release: '4ea48c4b1f0e9a77', appEnv: 'production' } as const;
const USER: FeedbackSession = { user: { id: 'u1', email: 'ana@example.com' } };

const failure = new Error('render failed');
let stillBroken = true;

function Broken() {
  if (stillBroken) throw failure;
  return 'recovered';
}

function fakeSupabase(session: FeedbackSession | null) {
  const sent: Record<string, unknown>[] = [];
  const client = {
    auth: {
      getSession: async () => ({ data: { session }, error: null }),
      signInAnonymously: async () => ({ data: { session }, error: null }),
    },
    rpc: async (_fn: string, args: Record<string, unknown>) => {
      sent.push(args);
      return { data: null, error: null };
    },
  };
  return { client: client as unknown as Client, sent };
}

const mounted: { root: Root; container: HTMLElement }[] = [];

async function renderAt(
  path: string,
  report: (error: unknown) => void,
  session: FeedbackSession | null = USER,
) {
  jest.mocked(useAuth).mockReturnValue({ session } as never);
  const supabase = fakeSupabase(session);
  const rootRoute = createRootRoute({ component: Outlet, ...reportRenderErrors(report, BUILD) });
  const router = createRouter({
    routeTree: rootRoute.addChildren([
      createRoute({ getParentRoute: () => rootRoute, path: '/', component: () => 'home' }),
      createRoute({ getParentRoute: () => rootRoute, path: '/media/$id', component: Broken }),
    ]),
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  mounted.push({ root, container });
  await act(async () => {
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
          <RouterProvider router={router} />
        </ClientProvider>
      </I18nextProvider>,
    );
    await router.load();
  });

  const button = (name: string) =>
    [...container.querySelectorAll('button')].find((found) => found.textContent === name) ?? null;
  const labelled = <T extends HTMLElement>(name: string) => {
    const label = [...container.querySelectorAll('label')].find((found) =>
      found.textContent?.startsWith(name),
    );
    return (label?.control ?? null) as T | null;
  };
  const setValue = (element: HTMLTextAreaElement, value: string) => {
    const prototype = Object.getPrototypeOf(element);
    Object.getOwnPropertyDescriptor(prototype, 'value')?.set?.call(element, value);
    element.dispatchEvent(new Event('input', { bubbles: true }));
  };
  return {
    container,
    sent: supabase.sent,
    button,
    labelled,
    heading: () => container.querySelector('h1'),
    form: () => container.querySelector<HTMLElement>('section'),
    status: () => container.querySelector('[role="status"]')?.textContent ?? '',
    click: (name: string) => act(async () => button(name)?.click()),
    pick: (kind: string) => act(async () => labelled<HTMLInputElement>(kind)?.click()),
    write: (value: string) =>
      act(async () => {
        const field = labelled<HTMLTextAreaElement>('Your message');
        if (field) setValue(field, value);
      }),
  };
}

describe('reportRenderErrors', () => {
  beforeEach(() => {
    stillBroken = true;
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(async () => {
    for (const { root, container } of mounted.splice(0)) {
      await act(async () => root.unmount());
      container.remove();
    }
    for (const toast of toasts.getState()) toasts.dismiss(toast.id);
    jest.restoreAllMocks();
    await i18n.changeLanguage('en');
  });

  it('reports an error a route throws while rendering, and shows the crash screen', async () => {
    const report = jest.fn();

    const crash = await renderAt('/media/42', report);

    expect(report).toHaveBeenCalledWith(failure);
    expect(crash.heading()?.textContent).toBe('Something went wrong');
    expect(document.activeElement).toBe(crash.heading());
    expect(crash.container.textContent).toContain('This page couldn’t be shown.');
    expect(crash.button('Try again')).not.toBeNull();
    expect(crash.button('Tell us what happened')).not.toBeNull();
    expect(crash.form()).toBeNull();
  });

  it('reports nothing while every route renders', async () => {
    const report = jest.fn();

    const page = await renderAt('/', report);

    expect(report).not.toHaveBeenCalled();
    expect(page.container.textContent).toBe('home');
  });

  it('renders the route again on Try again, once the error is gone', async () => {
    const crash = await renderAt('/media/42', jest.fn());
    stillBroken = false;

    await crash.click('Try again');

    expect(crash.container.textContent).toBe('recovered');
  });

  it('opens the Feedback form on Tell us what happened, and thanks after a send', async () => {
    const crash = await renderAt('/media/42', jest.fn());

    await crash.click('Tell us what happened');

    expect(crash.form()).not.toBeNull();
    expect(crash.button('Tell us what happened')?.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(crash.labelled('Your message'));

    await crash.pick('A problem');
    await crash.write('The page went blank');
    await crash.click('Send');

    expect(crash.sent[0]).toMatchObject({
      p_kind: 'problem',
      p_message: 'The page went blank',
      p_app: 'web',
      p_app_version: '4ea48c4b1f0e',
      p_screen: '/media/:id',
    });
    expect(crash.form()).toBeNull();
    expect(document.activeElement).toBe(crash.button('Tell us what happened'));
    expect(crash.status()).toContain("Thanks, it's sent. Every message gets read.");
  });

  it('closes the form on Close and keeps the draft', async () => {
    const crash = await renderAt('/media/42', jest.fn());
    await crash.click('Tell us what happened');
    await crash.write('Half a thought');

    await crash.click('Close');

    expect(crash.form()).toBeNull();
    expect(document.activeElement).toBe(crash.button('Tell us what happened'));
    await crash.click('Tell us what happened');
    expect(crash.labelled<HTMLTextAreaElement>('Your message')?.value).toBe('Half a thought');
  });

  it('speaks French', async () => {
    await i18n.changeLanguage('fr');

    const crash = await renderAt('/media/42', jest.fn());

    expect(crash.heading()?.textContent).toBe('Une erreur est survenue');
    expect(crash.container.textContent).toContain('Cette page n’a pas pu s’afficher.');
    expect(crash.button('Réessayer')).not.toBeNull();
    expect(crash.button('Raconter ce qui s’est passé')).not.toBeNull();
  });
});

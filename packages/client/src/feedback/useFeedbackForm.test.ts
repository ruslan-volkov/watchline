/** @jest-environment @stryker-mutator/jest-runner/jest-env/jsdom */
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';

import type { Enums } from '@watchline/domain';

import {
  type Client,
  ClientProvider,
  type FeedbackContext,
  type FeedbackForm,
  type FeedbackSession,
  type MediaProvider,
  useFeedbackForm,
} from '@watchline/client';
import { guestRefused, languageAsked, sessionOf } from '../auth/fakeSession';
import { newClientInEachTest } from '../fakeClient';
import { answerWith } from '../fakeSupabase';

const WEB: FeedbackContext = {
  app: 'web',
  appVersion: '1.4.0',
  os: 'Firefox',
  osVersion: '134',
  screen: '/media/:id',
  appEnv: 'production',
};

const USER: FeedbackSession = { user: { id: 'u1', email: 'ana@example.com' } };
const GUEST: FeedbackSession = { user: { id: 'guest', is_anonymous: true } };

type Failure = 'limit' | 'offline' | 'guestRefused';

const newClient = newClientInEachTest();

function fakeSupabase({ session = null as FeedbackSession | null } = {}) {
  const calls: string[] = [];
  const sent: unknown[] = [];
  const failures: Failure[] = [];
  answerWith(({ method, path, body }) => {
    switch (`${method} ${path}`) {
      case 'POST /auth/v1/signup':
        calls.push(`guest:${languageAsked(body)}`);
        if (failures[0] !== 'guestRefused') return { body: sessionOf('guest', GUEST.user) };
        failures.shift();
        return guestRefused;
      case 'POST /rest/v1/rpc/send_feedback': {
        calls.push('send_feedback');
        const failure = failures.shift();
        if (failure === 'limit') {
          return { status: 400, body: { code: 'WL429', message: 'feedback_limit_reached' } };
        }
        if (failure === 'offline') throw new TypeError('Failed to fetch');
        sent.push(body);
        return { status: 204 };
      }
      default:
        throw new Error(`Unexpected request ${method} ${path}`);
    }
  });
  return {
    client: newClient(session && sessionOf(session.user.id, session.user)),
    calls,
    sent,
    failNext: (...next: Failure[]) => failures.push(...next),
  };
}

const roots: Root[] = [];
afterEach(async () => {
  for (const root of roots.splice(0)) await act(async () => root.unmount());
});

interface Mounted {
  form: () => FeedbackForm;
  signedInAs: (session: FeedbackSession | null) => Promise<void>;
  close: () => Promise<void>;
  reopen: () => Promise<void>;
  type: (patch: Parameters<FeedbackForm['update']>[0]) => Promise<void>;
  send: () => Promise<boolean>;
}

const probe: {
  context: FeedbackContext;
  session: FeedbackSession | null;
  latest?: FeedbackForm;
} = { context: WEB, session: null };

function Probe() {
  probe.latest = useFeedbackForm({ context: probe.context, session: probe.session });
  return null;
}

async function openForm(
  client: Client,
  {
    session = null as FeedbackSession | null,
    welcomesGuests = true,
    context = WEB,
    language = 'fr' as Enums<'app_language'>,
  } = {},
): Promise<Mounted> {
  probe.context = context;
  probe.session = session;
  probe.latest = undefined;
  let open = true;
  const root = createRoot(document.createElement('div'));
  roots.push(root);
  const render = () => {
    const children = open ? createElement(Probe) : null;
    return act(async () =>
      root.render(
        createElement(ClientProvider, {
          client,
          supabaseUrl: 'http://localhost',
          catalogue: {} as MediaProvider,
          track: () => undefined,
          session: null,
          language,
          welcomesGuests,
          children,
        }),
      ),
    );
  };
  await render();
  const form = () => {
    if (!probe.latest) throw new Error('the form is closed');
    return probe.latest;
  };
  return {
    form,
    signedInAs: async (next) => {
      probe.session = next;
      await render();
    },
    close: async () => {
      open = false;
      probe.latest = undefined;
      await render();
    },
    reopen: async () => {
      open = true;
      await render();
    },
    type: (patch) => act(async () => form().update(patch)),
    send: async () => {
      let result = false;
      await act(async () => {
        result = await form().send();
      });
      return result;
    },
  };
}

const ANY_PROBLEM = { kind: 'problem', message: 'The Home row is empty' } as const;

describe('validation on Send', () => {
  test('a form sent empty names the missing kind and message, and sends nothing', async () => {
    const supabase = fakeSupabase();
    const mounted = await openForm(supabase.client);

    expect(await mounted.send()).toBe(false);

    expect(mounted.form().errors).toEqual({ kind: 'missing', message: 'missing' });
    expect(supabase.calls).toEqual([]);
  });

  test('nothing is said before Send is pressed', async () => {
    const supabase = fakeSupabase();
    const mounted = await openForm(supabase.client);

    expect(mounted.form().errors).toEqual({});
    expect(mounted.form().draft).toEqual({ message: '', kind: null, wantsReply: false, email: '' });
  });

  test('a message of only spaces and line breaks is missing', async () => {
    const supabase = fakeSupabase();
    const mounted = await openForm(supabase.client);

    await mounted.type({ kind: 'idea', message: '  \n\t ' });
    await mounted.send();

    expect(mounted.form().errors).toEqual({ message: 'missing' });
  });

  test('a message is refused over the 2,000 characters the form shows, counted as the database does', async () => {
    const supabase = fakeSupabase({ session: USER });
    const mounted = await openForm(supabase.client, { session: USER });
    expect(mounted.form().messageLimit).toBe(2000);

    await mounted.type({ kind: 'idea', message: `  ${'é'.repeat(2000)}\n` });
    expect(await mounted.send()).toBe(true);

    await mounted.type({ kind: 'idea', message: '🎬'.repeat(2001) });
    expect(await mounted.send()).toBe(false);
    expect(mounted.form().errors).toEqual({ message: 'tooLong' });
  });

  test('a typed email that is not shaped like an address is refused', async () => {
    const supabase = fakeSupabase({ session: GUEST });
    const mounted = await openForm(supabase.client, { session: GUEST });

    await mounted.type({ ...ANY_PROBLEM, email: 'ana@example' });
    await mounted.send();

    expect(mounted.form().errors).toEqual({ email: 'malformed' });
    expect(supabase.calls).toEqual([]);
  });

  test('an error goes as soon as its field is fixed, and the others stay', async () => {
    const supabase = fakeSupabase({ session: GUEST });
    const mounted = await openForm(supabase.client, { session: GUEST });
    await mounted.type({ email: 'ana@example' });
    await mounted.send();

    await mounted.type({ message: ' ' });
    expect(mounted.form().errors).toEqual({
      kind: 'missing',
      message: 'missing',
      email: 'malformed',
    });
    await mounted.type({ message: 'T' });
    expect(mounted.form().errors).toEqual({ kind: 'missing', email: 'malformed' });
    await mounted.type({ kind: 'idea' });
    expect(mounted.form().errors).toEqual({ email: 'malformed' });
    await mounted.type({ email: 'ana@example.com' });
    expect(mounted.form().errors).toEqual({});
  });

  test('a fixed field says nothing more until the next Send', async () => {
    const supabase = fakeSupabase({ session: USER });
    const mounted = await openForm(supabase.client, { session: USER });
    await mounted.type({ kind: 'idea' });
    await mounted.send();

    await mounted.type({ message: 'T' });
    await mounted.type({ message: '' });

    expect(mounted.form().errors).toEqual({});
  });

  test('fixing every field lets the next Send through and clears what was said', async () => {
    const supabase = fakeSupabase({ session: USER });
    const mounted = await openForm(supabase.client, { session: USER });
    await mounted.send();

    await mounted.type(ANY_PROBLEM);
    expect(await mounted.send()).toBe(true);

    expect(mounted.form().errors).toEqual({});
  });
});

describe('what is sent', () => {
  test('a User sends the kind, the trimmed message, their reply choice and the context, never who or when', async () => {
    const supabase = fakeSupabase({ session: USER });
    const mounted = await openForm(supabase.client, { session: USER });

    await mounted.type({ kind: 'problem', message: '\n The Home row is empty ', wantsReply: true });
    await mounted.send();

    expect(supabase.sent).toEqual([
      {
        p_kind: 'problem',
        p_message: 'The Home row is empty',
        p_wants_reply: true,
        p_app: 'web',
        p_app_version: '1.4.0',
        p_os: 'Firefox',
        p_os_version: '134',
        p_screen: '/media/:id',
        p_language: 'fr',
        p_app_env: 'production',
      },
    ]);
  });

  test('a User sees their account email beside the reply checkbox, and never sends an email', async () => {
    const supabase = fakeSupabase({ session: USER });
    const mounted = await openForm(supabase.client, { session: USER });

    expect(mounted.form().reply).toEqual({
      control: 'accountEmail',
      accountEmail: 'ana@example.com',
    });
    await mounted.type({ ...ANY_PROBLEM, email: 'other@example.com' });
    await mounted.send();

    expect(supabase.sent[0]).toMatchObject({ p_wants_reply: false });
    expect(supabase.sent[0]).not.toHaveProperty('p_email');
  });

  test('a Guest who types an email wants a reply to it; one who leaves it empty does not', async () => {
    const supabase = fakeSupabase({ session: GUEST });
    const mounted = await openForm(supabase.client, { session: GUEST });
    expect(mounted.form().reply).toEqual({ control: 'typedEmail', sentAsGuest: false });

    await mounted.type({ ...ANY_PROBLEM, email: ' ana@example.com ' });
    await mounted.send();
    await mounted.type({ ...ANY_PROBLEM, email: '   ' });
    await mounted.send();

    expect(supabase.sent[0]).toMatchObject({ p_wants_reply: true, p_email: 'ana@example.com' });
    expect(supabase.sent[1]).toMatchObject({ p_wants_reply: false });
    expect(supabase.sent[1]).not.toHaveProperty('p_email');
  });

  test('a crash before any route resolved sends no screen', async () => {
    const supabase = fakeSupabase({ session: USER });
    const mounted = await openForm(supabase.client, {
      session: USER,
      context: { ...WEB, screen: null },
      language: 'en',
    });
    await mounted.type(ANY_PROBLEM);

    await mounted.send();

    expect(supabase.sent[0]).toMatchObject({ p_language: 'en' });
    expect(supabase.sent[0]).not.toHaveProperty('p_screen');
  });
});

describe('Guests', () => {
  test('a visitor is told they send as a guest, and opening or typing creates nothing', async () => {
    const supabase = fakeSupabase();
    const mounted = await openForm(supabase.client);

    await mounted.type({ ...ANY_PROBLEM, email: 'ana@example.com' });

    expect(mounted.form().reply).toEqual({ control: 'typedEmail', sentAsGuest: true });
    expect(supabase.calls).toEqual([]);
  });

  test('a visitor’s Send creates the Guest, then sends their Feedback', async () => {
    const supabase = fakeSupabase();
    const mounted = await openForm(supabase.client);
    await mounted.type(ANY_PROBLEM);

    expect(await mounted.send()).toBe(true);

    expect(supabase.calls).toEqual(['guest:fr', 'send_feedback']);
  });

  test('a visitor whose form is refused creates no Guest', async () => {
    const supabase = fakeSupabase();
    const mounted = await openForm(supabase.client);

    await mounted.send();

    expect(supabase.calls).toEqual([]);
  });

  test('someone with a session creates no Guest', async () => {
    for (const session of [USER, GUEST]) {
      const supabase = fakeSupabase({ session });
      const mounted = await openForm(supabase.client, { session });
      await mounted.type(ANY_PROBLEM);

      await mounted.send();

      expect(supabase.calls).toEqual(['send_feedback']);
    }
  });

  test('an app that does not welcome Guests never creates one', async () => {
    const supabase = fakeSupabase();
    const mounted = await openForm(supabase.client, { welcomesGuests: false });
    await mounted.type(ANY_PROBLEM);

    await mounted.send();

    expect(supabase.calls).toEqual(['send_feedback']);
  });
});

describe('failures', () => {
  test('a Guest who could not be created is "sending failed", sends nothing and keeps the draft', async () => {
    const supabase = fakeSupabase();
    supabase.failNext('guestRefused');
    const mounted = await openForm(supabase.client);
    await mounted.type({ ...ANY_PROBLEM, email: 'ana@example.com' });

    expect(await mounted.send()).toBe(false);

    expect(mounted.form().failure).toBe('sendingFailed');
    expect(mounted.form().status).toBe('idle');
    expect(mounted.form().draft).toEqual({
      ...ANY_PROBLEM,
      wantsReply: false,
      email: 'ana@example.com',
    });
    expect(supabase.calls).toEqual(['guest:fr']);
  });

  test('a send that fails is "sending failed" and keeps the draft', async () => {
    const supabase = fakeSupabase({ session: USER });
    supabase.failNext('offline');
    const mounted = await openForm(supabase.client, { session: USER });
    await mounted.type({ ...ANY_PROBLEM, wantsReply: true });

    await mounted.send();

    expect(mounted.form().failure).toBe('sendingFailed');
    expect(mounted.form().draft).toEqual({ ...ANY_PROBLEM, wantsReply: true, email: '' });
  });

  test('the limit is told apart from other failures, and keeps the draft', async () => {
    const supabase = fakeSupabase({ session: USER });
    supabase.failNext('limit');
    const mounted = await openForm(supabase.client, { session: USER });
    await mounted.type(ANY_PROBLEM);

    await mounted.send();

    expect(mounted.form().failure).toBe('limitReached');
    expect(mounted.form().draft.message).toBe(ANY_PROBLEM.message);
  });

  test('a retry after the Guest was created but the send failed uses that Guest and keeps the draft', async () => {
    const supabase = fakeSupabase();
    supabase.failNext('offline');
    const mounted = await openForm(supabase.client);
    await mounted.type(ANY_PROBLEM);
    await mounted.send();
    await mounted.signedInAs(GUEST);
    expect(mounted.form().draft.message).toBe(ANY_PROBLEM.message);

    expect(await mounted.send()).toBe(true);

    expect(supabase.calls).toEqual(['guest:fr', 'send_feedback', 'send_feedback']);
    expect(mounted.form().failure).toBeNull();
  });

  test('a retry before the app hands over the new Guest’s session still uses that Guest', async () => {
    const supabase = fakeSupabase();
    supabase.failNext('offline');
    const mounted = await openForm(supabase.client);
    await mounted.type(ANY_PROBLEM);
    await mounted.send();

    expect(await mounted.send()).toBe(true);

    expect(supabase.calls).toEqual(['guest:fr', 'send_feedback', 'send_feedback']);
  });
});

describe('sending', () => {
  test('Send says it is sending, then sent', async () => {
    const supabase = fakeSupabase({ session: USER });
    const mounted = await openForm(supabase.client, { session: USER });
    await mounted.type(ANY_PROBLEM);
    expect(mounted.form().status).toBe('idle');

    let sending: Promise<boolean> | undefined;
    act(() => {
      sending = mounted.form().send();
    });
    expect(mounted.form().status).toBe('sending');
    await act(async () => {
      await sending;
    });

    expect(mounted.form().status).toBe('sent');
  });

  test('a second Send while one is running sends nothing', async () => {
    const supabase = fakeSupabase({ session: USER });
    const mounted = await openForm(supabase.client, { session: USER });
    await mounted.type(ANY_PROBLEM);

    let results: boolean[] = [];
    await act(async () => {
      results = await Promise.all([mounted.form().send(), mounted.form().send()]);
    });

    expect(results).toEqual([true, false]);
    expect(supabase.calls).toEqual(['send_feedback']);
  });
});

describe('the draft', () => {
  test('closing the form keeps the draft', async () => {
    const supabase = fakeSupabase({ session: USER });
    const mounted = await openForm(supabase.client, { session: USER });
    await mounted.type({ ...ANY_PROBLEM, wantsReply: true });

    await mounted.close();
    await mounted.reopen();

    expect(mounted.form().draft).toEqual({ ...ANY_PROBLEM, wantsReply: true, email: '' });
  });

  test('a sent Feedback clears the draft', async () => {
    const supabase = fakeSupabase({ session: USER });
    const mounted = await openForm(supabase.client, { session: USER });
    await mounted.type({ ...ANY_PROBLEM, wantsReply: true });

    await mounted.send();

    expect(mounted.form().draft).toEqual({ message: '', kind: null, wantsReply: false, email: '' });
  });

  test('a change of account clears the draft, even while the form is closed', async () => {
    const supabase = fakeSupabase({ session: USER });
    const mounted = await openForm(supabase.client, { session: USER });
    await mounted.type(ANY_PROBLEM);

    await mounted.signedInAs(null);
    expect(mounted.form().draft.message).toBe('');

    await mounted.type(ANY_PROBLEM);
    await mounted.close();
    await mounted.signedInAs({ user: { id: 'u2', email: 'bo@example.com' } });
    await mounted.reopen();
    expect(mounted.form().draft.message).toBe('');
  });

  test('a visitor who becomes a Guest by sending keeps the draft a failed send left', async () => {
    const supabase = fakeSupabase();
    supabase.failNext('limit');
    const mounted = await openForm(supabase.client);
    await mounted.type(ANY_PROBLEM);

    await mounted.send();
    await mounted.signedInAs(GUEST);

    expect(mounted.form().draft.message).toBe(ANY_PROBLEM.message);
  });

  test('a visitor whose Guest could not be created, then becomes one some other way, loses the draft', async () => {
    const supabase = fakeSupabase();
    supabase.failNext('guestRefused');
    const mounted = await openForm(supabase.client);
    await mounted.type(ANY_PROBLEM);
    await mounted.send();

    await mounted.signedInAs(GUEST);

    expect(mounted.form().draft.message).toBe('');
  });

  test('a visitor who becomes a Guest some other way, as by a first Track, loses the draft', async () => {
    const supabase = fakeSupabase();
    const mounted = await openForm(supabase.client);
    await mounted.type(ANY_PROBLEM);

    await mounted.signedInAs(GUEST);

    expect(mounted.form().draft.message).toBe('');
  });
});

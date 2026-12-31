/** @jest-environment @stryker-mutator/jest-runner/jest-env/jsdom */
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';

import {
  type Client,
  ClientProvider,
  type MediaProvider,
  type ReportForm,
  useReportForm,
} from '@watchline/client';

type Reply = { code: string; message: string } | null;

function fakeSupabase(failures: Reply[]) {
  const requests: { fn: string; args: Record<string, unknown> }[] = [];
  const client = {
    rpc: async (fn: string, args: Record<string, unknown>) => {
      requests.push({ fn, args });
      return { data: null, error: failures.shift() ?? null };
    },
  };
  return { client: client as unknown as Client, requests };
}

const BOB = '00000000-0000-0000-0000-00000000000b';

const roots: Root[] = [];
afterEach(async () => {
  for (const root of roots.splice(0)) await act(async () => root.unmount());
});

const probe: { latest?: ReportForm } = {};

function Probe({ reportedId }: { reportedId: string }) {
  probe.latest = useReportForm(reportedId);
  return null;
}

async function openSheet(failures: Reply[] = []) {
  const { client, requests } = fakeSupabase(failures);
  const root = createRoot(document.createElement('div'));
  roots.push(root);
  const children = createElement(Probe, { reportedId: BOB });
  await act(async () =>
    root.render(
      createElement(ClientProvider, {
        client,
        supabaseUrl: 'http://127.0.0.1:54321',
        catalogue: {} as MediaProvider,
        track: () => undefined,
        session: { userId: 'alice', timeZone: null },
        language: 'fr',
        children,
      }),
    ),
  );
  const form = () => {
    if (!probe.latest) throw new Error('not rendered');
    return probe.latest;
  };
  return {
    requests,
    form,
    type: (patch: Parameters<ReportForm['update']>[0]) => act(async () => form().update(patch)),
    send: async () => {
      let sent = false;
      await act(async () => {
        sent = await form().send();
      });
      return sent;
    },
  };
}

const LIMIT = { code: 'WL429', message: 'report_limit_reached' };
const OFFLINE = { code: '', message: 'TypeError: Failed to fetch' };

describe('useReportForm', () => {
  test('asks for a reason before sending anything', async () => {
    const sheet = await openSheet();

    expect(await sheet.send()).toBe(false);

    expect(sheet.form().errors).toEqual({ reason: 'missing' });
    expect(sheet.requests).toEqual([]);
  });

  test('sends who is reported, the reason and the trimmed explanation, and nothing else', async () => {
    const sheet = await openSheet();
    await sheet.type({ reason: 'harassment', explanation: '  Il m’insulte.\n' });

    expect(await sheet.send()).toBe(true);

    expect(sheet.requests).toEqual([
      {
        fn: 'send_report',
        args: { p_reported: BOB, p_reason: 'harassment', p_explanation: 'Il m’insulte.' },
      },
    ]);
    expect(sheet.form().status).toBe('sent');
  });

  test('sends no explanation when none was typed', async () => {
    const sheet = await openSheet();
    await sheet.type({ reason: 'spam', explanation: '  ' });

    await sheet.send();

    expect(sheet.requests[0]?.args).toEqual({
      p_reported: BOB,
      p_reason: 'spam',
      p_explanation: undefined,
    });
  });

  test('counts the explanation as it will be stored, without the spaces at either end', async () => {
    const sheet = await openSheet();
    await sheet.type({ explanation: ' \n🎬é \t' });

    expect(sheet.form().explanationLength).toBe(2);
  });

  test('refuses an explanation over 500 characters without sending it', async () => {
    const sheet = await openSheet();
    await sheet.type({ reason: 'other', explanation: 'é'.repeat(501) });

    expect(await sheet.send()).toBe(false);

    expect(sheet.form().errors).toEqual({ explanation: 'tooLong' });
    expect(sheet.form().explanationLimit).toBe(500);
    expect(sheet.requests).toEqual([]);
  });

  test('keeps what was typed when sending fails, and sends it on the next try', async () => {
    const sheet = await openSheet([OFFLINE]);
    await sheet.type({ reason: 'impersonation', explanation: 'Se fait passer pour moi' });

    expect(await sheet.send()).toBe(false);

    expect(sheet.form().failure).toBe('sendingFailed');
    expect(sheet.form().status).toBe('idle');
    expect(sheet.form().draft).toEqual({
      reason: 'impersonation',
      explanation: 'Se fait passer pour moi',
    });

    expect(await sheet.send()).toBe(true);
    expect(sheet.form().failure).toBeNull();
    expect(sheet.requests).toHaveLength(2);
  });

  test('tells the limit of 5 a day apart from a failed send', async () => {
    const sheet = await openSheet([LIMIT]);
    await sheet.type({ reason: 'spam' });

    await sheet.send();

    expect(sheet.form().failure).toBe('limitReached');
    expect(sheet.form().draft.reason).toBe('spam');
  });
});

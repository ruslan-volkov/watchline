/** @jest-environment jsdom */
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';

import { signIn, signInFromLink, signUp, useAuth } from '@watchline/client';
import { Announcer } from '../announce/Announcer';
import { i18n } from '../i18n/i18n';
import { ConfirmPage } from './ConfirmPage';
import { LoadingPage } from './LoadingPage';
import { ProfileUnavailablePage } from './ProfileUnavailablePage';
import { SignInPage } from './SignInPage';
import { SignUpPage } from './SignUpPage';

const mockTrack = jest.fn();

jest.mock('@watchline/client', () => ({
  signIn: jest.fn(),
  sendAuthFailure: () => {},
  signInFromLink: jest.fn(),
  signUp: jest.fn(),
  useAuth: jest.fn(),
  useAnalytics: () => mockTrack,
  useLanguage: () => 'en',
}));
jest.mock('../lib/supabase', () => ({ client: {} }));
jest.mock('../lib/webAnalytics', () => ({ analytics: { reportAuthFailure: () => {} } }));
jest.mock('../lib/AnalyticsField', () => ({ AnalyticsField: () => null }));
jest.mock('@tanstack/react-router', () => ({
  Link: ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a>,
}));

let root: Root;

beforeEach(async () => {
  await i18n.changeLanguage('en');
  mockTrack.mockClear();
  jest.mocked(useAuth).mockReturnValue({ session: null, retryProfile: async () => {} } as never);
});

afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
});

async function show(page: ReactNode) {
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () =>
    root.render(
      <I18nextProvider i18n={i18n}>
        {page}
        <Announcer />
      </I18nextProvider>,
    ),
  );
}

const statusRegions = () => [...document.querySelectorAll('[role="status"]')];
const announced = () => statusRegions().map((region) => region.textContent);
const alert = () => document.querySelector('[role="alert"]');
const titles = () => [...document.querySelectorAll('h1')].map((title) => title.textContent);

function fill(label: string, value: string) {
  const field = [...document.querySelectorAll('label')]
    .find((found) => found.textContent?.startsWith(label))
    ?.querySelector('input');
  if (!field) throw new Error(`no field labelled ${label}`);
  const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  setValue?.call(field, value);
  field.dispatchEvent(new Event('input', { bubbles: true }));
}

describe('the pages outside the main layout', () => {
  it('announce loading in the one status region', async () => {
    await show(<LoadingPage />);

    expect(announced()).toEqual(['Loading…']);
  });

  it('announce that a confirmation link is signing in', async () => {
    jest.mocked(signInFromLink).mockReturnValue(new Promise(() => {}));
    await show(<ConfirmPage />);

    expect(announced()).toEqual(['Signing in…']);
  });

  it('show a failed confirmation link as an alert under one title', async () => {
    jest.mocked(signInFromLink).mockRejectedValue(new Error('expired'));
    await show(<ConfirmPage />);

    expect(alert()?.textContent).toContain(i18n.t('confirm.failedBody'));
    expect(titles()).toEqual([i18n.t('confirm.failedTitle')]);
  });

  it('show an unavailable profile as an alert under one title', async () => {
    await show(<ProfileUnavailablePage />);

    expect(alert()).not.toBeNull();
    expect(titles()).toHaveLength(1);
  });

  it('announce that the sign-up email is sent', async () => {
    jest.mocked(signUp).mockResolvedValue({ needsConfirmation: true } as never);
    await show(<SignUpPage />);
    await act(async () => {
      fill('Email', 'ada@test.local');
      fill('Password', 'test-password-123');
    });
    await act(async () => document.querySelector('form')?.requestSubmit());

    expect(announced()).toEqual([i18n.t('signUp.checkEmail')]);
    expect(titles()).toHaveLength(1);
  });
});

describe('signing in', () => {
  async function signInAs(email: string) {
    await show(<SignInPage />);
    await act(async () => {
      fill('Email', email);
      fill('Password', 'test-password-123');
    });
    await act(async () => document.querySelector('form')?.requestSubmit());
  }

  it('sends signed_in by its method, never the address', async () => {
    jest.mocked(signIn).mockResolvedValue(undefined as never);
    await signInAs('ada@test.local');

    expect(mockTrack.mock.calls).toEqual([['signed_in', { method: 'email' }]]);
  });

  it('sends nothing when the sign-in is refused', async () => {
    jest.mocked(signIn).mockRejectedValue(new Error('Invalid login credentials'));
    await signInAs('ada@test.local');

    expect(mockTrack).not.toHaveBeenCalled();
  });
});

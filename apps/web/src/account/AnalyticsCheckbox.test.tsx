import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';

import { i18n } from '../i18n/i18n';
import type { AnalyticsClient } from '../lib/analytics';
import { AnalyticsCheckbox } from './AnalyticsCheckbox';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const mockSent: { event: string; props?: Record<string, unknown> }[] = [];
const mockConsent: { value: string | null } = { value: null };

jest.mock('../lib/webAnalytics', () => {
  const { createAnalytics } = jest.requireActual('../lib/analytics');
  const client: AnalyticsClient = {
    capture: (event, props) => {
      mockSent.push({ event, props });
    },
    identify: () => {},
    reset: () => {},
    register: () => {},
    opt_out_capturing: () => {},
    opt_in_capturing: () => {},
  };
  return {
    analytics: createAnalytics({
      start: () => client,
      appEnv: 'development',
      consent: {
        read: () => mockConsent.value,
        write: (value: string) => {
          mockConsent.value = value;
        },
      },
    }),
  };
});

const { analytics } = jest.requireMock(
  '../lib/webAnalytics',
) as typeof import('../lib/webAnalytics');

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  act(() => analytics.setEnabled(true));
  mockSent.length = 0;
});

function renderCheckbox() {
  act(() =>
    root.render(
      <I18nextProvider i18n={i18n}>
        <AnalyticsCheckbox />
      </I18nextProvider>,
    ),
  );
  const checkbox = container.querySelector<HTMLInputElement>('input[type="checkbox"]');
  if (!checkbox) throw new Error('no checkbox');
  return checkbox;
}

describe('AnalyticsCheckbox', () => {
  it('is named by the analytics choice and described by its hint', () => {
    const checkbox = renderCheckbox();
    const textOf = (attribute: string) =>
      document.getElementById(checkbox.getAttribute(attribute) ?? '')?.textContent;

    expect(textOf('aria-labelledby')).toBe('Share usage statistics');
    expect(textOf('aria-describedby')).toBe(
      'Usage events to improve the app. Never your email, your searches or your notes.',
    );
  });

  it('is checked for a visitor who never answered', () => {
    expect(renderCheckbox().checked).toBe(true);
  });

  it('turns analytics off, so nothing is sent afterwards', () => {
    const checkbox = renderCheckbox();

    act(() => checkbox.click());
    analytics.track('signed_up', { method: 'email' });

    expect(checkbox.checked).toBe(false);
    expect(analytics.enabled()).toBe(false);
    expect(mockConsent.value).toBe('off');
    expect(mockSent).toEqual([]);
  });

  it('sends setting_changed when analytics is turned back on', () => {
    act(() => analytics.setEnabled(false));
    const checkbox = renderCheckbox();

    act(() => checkbox.click());

    expect(checkbox.checked).toBe(true);
    expect(mockConsent.value).toBe('on');
    expect(mockSent).toEqual([
      { event: 'setting_changed', props: { setting: 'analytics', value: 'on' } },
    ]);
  });

  it('reflects a choice made in another checkbox', () => {
    const checkbox = renderCheckbox();

    act(() => analytics.setEnabled(false));

    expect(checkbox.checked).toBe(false);
  });
});

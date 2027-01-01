import { renderToStaticMarkup } from 'react-dom/server';

import { type ConsentStore, createAnalytics } from './analytics';
import { AnalyticsCheckbox, chooseAnalytics } from './AnalyticsCheckbox';
import { fakeClient, memoryConsent } from './analyticsFakes';

const user = { user: { id: 'user-1', is_anonymous: false } };

function setup(consent: ConsentStore = memoryConsent()) {
  const fake = fakeClient();
  const analytics = createAnalytics({ start: () => fake.client, consent, appEnv: 'staging' });
  return { ...fake, analytics };
}

const checkbox = (markup: string) => /<input[^>]*type="checkbox"[^>]*>/.exec(markup)?.[0] ?? '';

describe('AnalyticsCheckbox', () => {
  it('is unticked for a visitor who never answered', () => {
    const { analytics } = setup();

    const markup = renderToStaticMarkup(<AnalyticsCheckbox analytics={analytics} />);

    expect(checkbox(markup)).not.toBe('');
    expect(checkbox(markup)).not.toContain('checked=""');
  });

  it('is ticked for a visitor who said yes', () => {
    const { analytics } = setup(memoryConsent('on'));

    const markup = renderToStaticMarkup(<AnalyticsCheckbox analytics={analytics} />);

    expect(checkbox(markup)).toContain('checked=""');
  });

  it('shows the choice this browser already made elsewhere', () => {
    const { analytics } = setup(memoryConsent('off'));

    const markup = renderToStaticMarkup(<AnalyticsCheckbox analytics={analytics} />);

    expect(checkbox(markup)).not.toBe('');
    expect(checkbox(markup)).not.toContain('checked=""');
  });

  it('names the box with the analytics text, and describes it with the hint', () => {
    const { analytics } = setup();

    const markup = renderToStaticMarkup(<AnalyticsCheckbox analytics={analytics} />);

    const label = /<label[^>]*>[\s\S]*?<\/label>/.exec(markup)?.[0] ?? '';
    expect(label).toContain('analytics.share');
    expect(label).not.toContain('analytics.hint');
    const describedBy = /aria-describedby="([^"]+)"/.exec(checkbox(markup))?.[1];
    expect(markup).toMatch(new RegExp(`id="${describedBy}"[^>]*>analytics\\.hint<`));
  });
});

describe('chooseAnalytics', () => {
  it('records the opt-in as a setting_changed, and remembers it', () => {
    const consent = memoryConsent('off');
    const { analytics, sent } = setup(consent);

    chooseAnalytics(analytics, true);

    expect(sent).toEqual([
      { event: 'setting_changed', props: { setting: 'analytics', value: 'on' } },
    ]);
    expect(consent.value).toBe('on');
  });

  it('records nothing for the opt-out, and remembers it', () => {
    const consent = memoryConsent();
    const { analytics, sent } = setup(consent);

    chooseAnalytics(analytics, false);

    expect(sent).toEqual([]);
    expect(consent.value).toBe('off');
  });

  it('turned off before signing up, sends no signed_up and identifies no one', () => {
    const { analytics, sent, calls } = setup();

    chooseAnalytics(analytics, false);
    analytics.track('signed_up', { method: 'email' });
    analytics.setSession(user);

    expect(sent).toEqual([]);
    expect(calls.filter(([call]) => call === 'identify')).toEqual([]);
  });
});

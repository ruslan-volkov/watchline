import { renderToStaticMarkup } from 'react-dom/server';

import { type ConsentStore, createAnalytics } from './analytics';
import { AnalyticsConsentBar } from './AnalyticsConsentBar';
import { memoryConsent } from './analyticsFakes';

const setup = (consent: ConsentStore) =>
  createAnalytics({ start: () => null, consent, appEnv: 'staging' });

const buttons = (markup: string) =>
  [...markup.matchAll(/<button[^>]*class="([^"]*)"[^>]*>([^<]*)<\/button>/g)].map(
    ([, style, text]) => ({ style, text }),
  );

describe('AnalyticsConsentBar', () => {
  it('asks a visitor who never answered, with Refuse and Accept side by side', () => {
    const markup = renderToStaticMarkup(<AnalyticsConsentBar analytics={setup(memoryConsent())} />);

    expect(markup).toContain('analytics.ask.question');
    expect(markup).toContain('analytics.ask.body');
    const [refuse, accept] = buttons(markup);
    expect(refuse?.text).toBe('analytics.ask.refuse');
    expect(accept?.text).toBe('analytics.ask.accept');
    expect(refuse?.style).toBe(accept?.style);
  });

  it.each(['on', 'off'])('is gone once the answer is %s', (answer) => {
    const markup = renderToStaticMarkup(
      <AnalyticsConsentBar analytics={setup(memoryConsent(answer))} />,
    );

    expect(markup).toBe('');
  });

  it('is gone the moment the visitor answers', () => {
    const analytics = setup(memoryConsent());

    analytics.setEnabled(false);

    expect(renderToStaticMarkup(<AnalyticsConsentBar analytics={analytics} />)).toBe('');
  });
});

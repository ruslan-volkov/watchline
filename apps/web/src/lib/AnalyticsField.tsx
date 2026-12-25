import { AnalyticsCheckbox } from './AnalyticsCheckbox';
import { AnalyticsConsentBar } from './AnalyticsConsentBar';
import { analytics } from './webAnalytics';

export function AnalyticsField() {
  return <AnalyticsCheckbox analytics={analytics} />;
}

export function AnalyticsQuestion() {
  return <AnalyticsConsentBar analytics={analytics} />;
}

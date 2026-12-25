import { AnalyticsCheckbox } from './AnalyticsCheckbox';
import { analytics } from './webAnalytics';

export function AnalyticsField() {
  return <AnalyticsCheckbox analytics={analytics} />;
}

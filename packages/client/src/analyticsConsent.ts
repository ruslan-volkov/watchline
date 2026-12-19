export const ANALYTICS_CONSENT_HEADER = 'x-analytics-consent';

export const analyticsConsentValue = (sharesUsage: boolean) => (sharesUsage ? 'yes' : 'no');

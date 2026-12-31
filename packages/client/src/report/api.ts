import type { ReportReason } from '@watchline/domain';

import type { Client } from '../createClient';

export interface Report {
  reportedId: string;
  reason: ReportReason;
  explanation: string | null;
}

export class ReportLimitReached extends Error {
  constructor() {
    super('report_limit_reached');
    this.name = 'ReportLimitReached';
  }
}

const REPORT_LIMIT_CODE = 'WL429';

export async function sendReport(client: Client, report: Report): Promise<void> {
  const { error } = await client.rpc('send_report', {
    p_reported: report.reportedId,
    p_reason: report.reason,
    p_explanation: report.explanation ?? undefined,
  });
  if (error?.code === REPORT_LIMIT_CODE) throw new ReportLimitReached();
  if (error) throw error;
}

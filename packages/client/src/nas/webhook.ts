export function nasWebhookUrl(supabaseUrl: string, token: string): string {
  return `${supabaseUrl}/functions/v1/nas-download-complete?token=${token}`;
}

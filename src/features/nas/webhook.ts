/** Where Radarr and Sonarr post when a download finishes; the token is its only credential. */
export function nasWebhookUrl(supabaseUrl: string, token: string): string {
  return `${supabaseUrl}/functions/v1/nas-download-complete?token=${token}`;
}

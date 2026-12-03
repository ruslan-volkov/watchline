import { nasWebhookUrl } from './webhook';

describe('nasWebhookUrl', () => {
  it('points at the download-complete Edge Function of the Supabase project, with the token', () => {
    expect(nasWebhookUrl('http://127.0.0.1:54321', 'f3c1a2')).toBe(
      'http://127.0.0.1:54321/functions/v1/nas-download-complete?token=f3c1a2',
    );
  });
});

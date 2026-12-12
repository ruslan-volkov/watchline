import type { Client } from '../createClient';

type ConfirmationLink =
  | { kind: 'tokens'; accessToken: string; refreshToken: string }
  | { kind: 'code'; code: string }
  | { kind: 'refused'; reason: string };

/** The parameters of `url`'s query and fragment together: the project puts the tokens in
 *  the fragment, and a refusal in either. */
function linkParams(url: string): URLSearchParams {
  const [beforeHash, fragment = ''] = url.split('#', 2);
  const query = beforeHash.includes('?') ? beforeHash.slice(beforeHash.indexOf('?') + 1) : '';
  return new URLSearchParams([
    ...new URLSearchParams(query).entries(),
    ...new URLSearchParams(fragment).entries(),
  ]);
}

function readConfirmationLink(url: string): ConfirmationLink {
  const params = linkParams(url);
  const error = params.get('error_description') ?? params.get('error_code') ?? params.get('error');
  if (error) return { kind: 'refused', reason: error };
  const code = params.get('code');
  if (code) return { kind: 'code', code };
  const accessToken = params.get('access_token');
  const refreshToken = params.get('refresh_token');
  if (!accessToken || !refreshToken)
    return { kind: 'refused', reason: 'The link carries no session.' };
  return { kind: 'tokens', accessToken, refreshToken };
}

export async function signInFromLink(client: Client, url: string): Promise<void> {
  const link = readConfirmationLink(url);
  if (link.kind === 'refused') throw new Error(link.reason);
  if (link.kind === 'code') {
    const { error } = await client.auth.exchangeCodeForSession(link.code);
    if (error) throw error;
    return;
  }
  const { error } = await client.auth.setSession({
    access_token: link.accessToken,
    refresh_token: link.refreshToken,
  });
  if (error) throw error;
}

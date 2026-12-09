import type { Enums } from '@watchline/domain';

import type { Client } from '../createClient';

/** Signs in with e-mail and password; the auth listener routes onward. */
export async function signIn(client: Client, email: string, password: string): Promise<void> {
  const { error } = await client.auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw error;
}

/**
 * Creates the account, in the Language the app derived from the device or browser: the
 * sign-up trigger stores it on the profile. Resolves to whether the e-mail must be
 * confirmed first: the project then returns no session yet. Otherwise the auth listener
 * routes onward.
 */
export async function signUp(
  client: Client,
  email: string,
  password: string,
  language: Enums<'app_language'>,
): Promise<{ needsConfirmation: boolean }> {
  const { data, error } = await client.auth.signUp({
    email: email.trim(),
    password,
    options: { data: { language } },
  });
  if (error) throw error;
  return { needsConfirmation: !data.session };
}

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

/**
 * Delete Account: the delete-account Edge Function erases the signed-in User, their avatar
 * and everything that belongs to them, for good. Throws when it could not.
 */
export async function deleteAccount(client: Client): Promise<void> {
  const { error } = await client.functions.invoke('delete-account', { method: 'POST' });
  if (error) throw error;
}

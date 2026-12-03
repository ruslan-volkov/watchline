import type { Client } from '@/lib/createClient';

/** Signs in with e-mail and password; the auth listener routes onward. */
export async function signIn(client: Client, email: string, password: string): Promise<void> {
  const { error } = await client.auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw error;
}

/**
 * Creates the account. Resolves to whether the e-mail must be confirmed first:
 * the project then returns no session yet. Otherwise the auth listener routes onward.
 */
export async function signUp(
  client: Client,
  email: string,
  password: string,
): Promise<{ needsConfirmation: boolean }> {
  const { data, error } = await client.auth.signUp({ email: email.trim(), password });
  if (error) throw error;
  return { needsConfirmation: !data.session };
}

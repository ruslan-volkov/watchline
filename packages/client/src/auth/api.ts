import { type Enums, isGuest } from '@watchline/domain';

import type { Client } from '../createClient';

/** Signs in with e-mail and password; the auth listener routes onward. */
export async function signIn(client: Client, email: string, password: string): Promise<void> {
  const { error } = await client.auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw error;
}

/** What a sign-up needs besides the credentials. */
export interface SignUpOptions {
  /** The Language the app derived from the device or browser: the sign-up trigger stores it
   *  on the profile. */
  language: Enums<'app_language'>;
  /** Where the confirmation e-mail's link leads back to, in the running build or page, which
   *  signs the User in from it (`signInFromLink`). */
  confirmationUrl: string;
}

/**
 * Creates the account. Resolves to whether the e-mail must be confirmed first: the project
 * then returns no session yet. Otherwise the auth listener routes onward.
 *
 * A Guest keeps their account (ADR 0007): the e-mail and password are attached to it, so
 * their Watch Entries stay where they are, and they remain a Guest until they confirm. An
 * e-mail that belongs to a User is refused (`email_exists`) and the Guest is left as they
 * were; nothing is merged.
 */
export async function signUp(
  client: Client,
  email: string,
  password: string,
  { language, confirmationUrl }: SignUpOptions,
): Promise<{ needsConfirmation: boolean }> {
  const { data: current } = await client.auth.getSession();
  const address = email.trim();
  if (isGuest(current.session)) return attachToGuest(client, address, password, confirmationUrl);
  const { data, error } = await client.auth.signUp({
    email: address,
    password,
    options: { data: { language }, emailRedirectTo: confirmationUrl },
  });
  if (error) throw error;
  return { needsConfirmation: !data.session };
}

async function attachToGuest(
  client: Client,
  email: string,
  password: string,
  confirmationUrl: string,
): Promise<{ needsConfirmation: boolean }> {
  const { data, error } = await client.auth.updateUser(
    { email, password },
    { emailRedirectTo: confirmationUrl },
  );
  if (error) throw error;
  if (data.user.is_anonymous) return { needsConfirmation: true };
  // A project that confirms at once: the access token still says Guest until it is
  // refreshed, and the database refuses a Guest what a User may do.
  const { error: refreshError } = await client.auth.refreshSession();
  if (refreshError) throw refreshError;
  return { needsConfirmation: false };
}

/**
 * Makes whoever is on the page a Guest (ADR 0007) when nobody is signed in: an anonymous
 * sign-in, in the Language the page speaks, which the sign-up trigger stores on their
 * profile. Called on the first write, never on page load, so a passer-by creates no
 * account. Leaves a session already there alone, and two first writes at once share one
 * sign-in, so they create one Guest. Throws when the project refuses.
 */
export function becomeGuest(client: Client, language: Enums<'app_language'>): Promise<void> {
  const pending = guestsBeingCreated.get(client);
  if (pending) return pending;
  const creating = signInAsGuest(client, language).finally(() => guestsBeingCreated.delete(client));
  guestsBeingCreated.set(client, creating);
  return creating;
}

/** The Guest sign-in each client has under way, so a second first write waits for it. */
const guestsBeingCreated = new WeakMap<Client, Promise<void>>();

async function signInAsGuest(client: Client, language: Enums<'app_language'>): Promise<void> {
  const { data } = await client.auth.getSession();
  if (data.session) return;
  const { error } = await client.auth.signInAnonymously({ options: { data: { language } } });
  if (error) throw error;
}

/**
 * Delete Account: the delete-account Edge Function erases the signed-in User, their avatar
 * and everything that belongs to them, for good. Throws when it could not.
 */
export async function deleteAccount(client: Client): Promise<void> {
  const { error } = await client.functions.invoke('delete-account', { method: 'POST' });
  if (error) throw error;
}

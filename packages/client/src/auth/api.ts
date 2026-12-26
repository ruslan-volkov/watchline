import { type Enums, isGuest } from '@watchline/domain';

import type { Client } from '../createClient';

export async function signIn(client: Client, email: string, password: string): Promise<void> {
  const { error } = await client.auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw error;
}

export interface SignUpOptions {
  language: Enums<'app_language'>;
  confirmationUrl: string;
}

export async function signUp(
  client: Client,
  email: string,
  password: string,
  { language, confirmationUrl }: SignUpOptions,
): Promise<{ needsConfirmation: boolean }> {
  const { data: current, error: sessionError } = await client.auth.getSession();
  if (sessionError) throw sessionError;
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

export function becomeGuest(client: Client, language: Enums<'app_language'>): Promise<void> {
  const pending = guestsBeingCreated.get(client);
  if (pending) return pending;
  const creating = signInAsGuest(client, language).finally(() => guestsBeingCreated.delete(client));
  guestsBeingCreated.set(client, creating);
  return creating;
}

const guestsBeingCreated = new WeakMap<Client, Promise<void>>();

async function signInAsGuest(client: Client, language: Enums<'app_language'>): Promise<void> {
  const { data, error: sessionError } = await client.auth.getSession();
  if (sessionError) throw sessionError;
  if (data.session) return;
  const { error } = await client.auth.signInAnonymously({ options: { data: { language } } });
  if (error) throw error;
}

export async function deleteAccount(client: Client): Promise<void> {
  const { error } = await client.functions.invoke('delete-account', { method: 'POST' });
  if (error) throw error;
}

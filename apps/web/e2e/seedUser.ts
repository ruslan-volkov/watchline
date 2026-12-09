import type { APIRequestContext } from '@playwright/test';

import { localStack } from './localStack';

/** A User who can sign in: their email, password and Username. */
export interface SeededUser {
  email: string;
  password: string;
  username: string;
}

/**
 * Creates a signed-up User with a Username straight through the API, as the Maestro flows'
 * seed scripts do (apps/mobile/.maestro/scripts/seed-friend.js). The local stack confirms
 * no email, and a fresh account per run needs no reset of the database. With no Language
 * sent, the account starts in English.
 */
export async function seedUser(request: APIRequestContext, label: string): Promise<SeededUser> {
  const { apiUrl, anonKey } = localStack();
  const username = `${label}${Date.now() % 1_000_000}`;
  const user = { email: `${username}@test.local`, password: 'test-password-123', username };

  const signUp = await request.post(`${apiUrl}/auth/v1/signup`, {
    headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` },
    data: { email: user.email, password: user.password },
  });
  if (!signUp.ok()) throw new Error(`sign-up: ${signUp.status()} ${await signUp.text()}`);
  const { access_token: token, user: created } = await signUp.json();

  const profile = await request.patch(`${apiUrl}/rest/v1/profiles?id=eq.${created.id}`, {
    headers: { apikey: anonKey, Authorization: `Bearer ${token}` },
    data: { username },
  });
  if (!profile.ok()) throw new Error(`username: ${profile.status()} ${await profile.text()}`);
  return user;
}

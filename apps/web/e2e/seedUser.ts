import type { Enums } from '@watchline/domain';

import { localStack } from './localStack';

export interface SeededUser {
  email: string;
  password: string;
  username: string;
}

export async function seedUser(
  label: string,
  language: Enums<'app_language'> = 'en',
): Promise<SeededUser> {
  const { apiUrl, anonKey } = localStack();
  const username = `${label}${Date.now() % 1_000_000}`;
  const user = { email: `${username}@test.local`, password: 'test-password-123', username };

  const headers = {
    apikey: anonKey,
    Authorization: `Bearer ${anonKey}`,
    'Content-Type': 'application/json',
  };

  const signUp = await fetch(`${apiUrl}/auth/v1/signup`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ email: user.email, password: user.password }),
  });
  if (!signUp.ok) throw new Error(`sign-up: ${signUp.status} ${await signUp.text()}`);
  const { access_token: token, user: created } = (await signUp.json()) as {
    access_token: string;
    user: { id: string };
  };

  const profile = await fetch(`${apiUrl}/rest/v1/profiles?id=eq.${created.id}`, {
    method: 'PATCH',
    headers: { ...headers, Authorization: `Bearer ${token}` },
    body: JSON.stringify({ username, language }),
  });
  if (!profile.ok) throw new Error(`username: ${profile.status} ${await profile.text()}`);
  return user;
}

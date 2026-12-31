interface FakeUser {
  email?: string;
  is_anonymous?: boolean;
}

export type FakeSession = ReturnType<typeof sessionOf>;

export function sessionOf(userId: string, user: FakeUser = {}) {
  return {
    access_token: `token-${userId}`,
    refresh_token: `refresh-${userId}`,
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    user: {
      id: userId,
      aud: 'authenticated',
      app_metadata: {},
      user_metadata: {},
      created_at: '',
      ...user,
    },
  };
}

export const guestRefused = {
  status: 429,
  body: { code: 'over_request_rate_limit', message: 'Request rate limit reached' },
};

export const languageAsked = (signup: unknown) =>
  (signup as { data: { language: string } }).data.language;

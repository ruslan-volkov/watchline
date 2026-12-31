export type Area =
  | 'root'
  | 'auth'
  | 'onboarding'
  | 'app'
  /** A screen anyone may see with no session: every page of the web's main layout, unknown
   *  addresses included, where a passer-by tries Ostensibly before they are a Guest (ADR 0007). */
  | 'open'
  | 'public';

export type Destination = 'wait' | 'error' | 'signIn' | 'onboarding' | 'app' | 'stay';

export interface GuardSession {
  user: { id: string; is_anonymous?: boolean };
}

interface GuardInput {
  session: GuardSession | null;
  profile: { username: string | null } | null;
  profileError: unknown;
  initializing: boolean;
  area: Area;
}

export function isGuest(session: GuardSession | null): boolean {
  return session?.user.is_anonymous === true;
}

/** The navigation guard both apps map onto their routers. A Guest has no Username and
 *  never chooses one, so they are recognised before the Username is checked; and they
 *  need nothing from their profile to stay, so their first Track leaves the page alone. */
export function whereTo({
  session,
  profile,
  profileError,
  initializing,
  area,
}: GuardInput): Destination {
  if (area === 'public') return 'stay';
  if (initializing) return 'wait';
  if (isGuest(session)) return area === 'root' || area === 'onboarding' ? 'app' : 'stay';
  if (session && !profile) return profileError ? 'error' : 'wait';
  if (!session || !profile) {
    return area === 'auth' || area === 'onboarding' || area === 'open' ? 'stay' : 'signIn';
  }
  if (!profile.username) return area === 'onboarding' ? 'stay' : 'onboarding';
  return area === 'app' || area === 'open' ? 'stay' : 'app';
}

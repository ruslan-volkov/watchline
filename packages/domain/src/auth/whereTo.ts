/** Where a person is in an app, as the navigation guard sees it. */
export type Area =
  /** The app's entry point, before any screen. */
  | 'root'
  /** Sign-in, sign-up and the screens around them. */
  | 'auth'
  /** Choosing a Username. */
  | 'onboarding'
  /** Any screen of the app itself. */
  | 'app'
  /** A screen anyone may see with no session: the web's Media Search and Media details,
   *  where a passer-by tries Watchline before they are a Guest (ADR 0007). */
  | 'open';

/**
 * What the guard tells the app to do: hold, send the person somewhere, leave them be, or
 * show, where they are, that their profile could not be read (`error`).
 */
export type Destination = 'wait' | 'error' | 'signIn' | 'onboarding' | 'app' | 'stay';

/** The part of an auth session the guard reads: whether it is a Guest's. */
export interface GuardSession {
  user: { id: string; is_anonymous?: boolean };
}

interface GuardInput {
  /** The auth session, or null when nobody is signed in. */
  session: GuardSession | null;
  /** The signed-in User's profile, or null until it is read. */
  profile: { username: string | null } | null;
  /** Why the signed-in User's profile could not be read, or null when nothing failed. */
  profileError: unknown;
  /** True until the first session and profile read settles. */
  initializing: boolean;
  area: Area;
}

/** Whether `session` is a Guest's: a Supabase anonymous sign-in (ADR 0007). */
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
  if (initializing) return 'wait';
  if (isGuest(session)) return area === 'root' || area === 'onboarding' ? 'app' : 'stay';
  if (session && !profile) return profileError ? 'error' : 'wait';
  if (!session || !profile) {
    return area === 'auth' || area === 'onboarding' || area === 'open' ? 'stay' : 'signIn';
  }
  if (!profile.username) return area === 'onboarding' ? 'stay' : 'onboarding';
  return area === 'app' || area === 'open' ? 'stay' : 'app';
}

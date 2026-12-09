/** Where a person is in an app, as the navigation guard sees it. */
export type Area =
  /** The app's entry point, before any screen. */
  | 'root'
  /** Sign-in, sign-up and the screens around them. */
  | 'auth'
  /** Choosing a Username. */
  | 'onboarding'
  /** Any screen of the app itself. */
  | 'app';

/**
 * What the guard tells the app to do: hold, send the person somewhere, leave them be, or
 * show, where they are, that their profile could not be read (`error`).
 */
export type Destination = 'wait' | 'error' | 'signIn' | 'onboarding' | 'app' | 'stay';

interface GuardInput {
  /** The auth session, or null when nobody is signed in. */
  session: object | null;
  /** The signed-in User's profile, or null until it is read. */
  profile: { username: string | null } | null;
  /** Why the signed-in User's profile could not be read, or null when nothing failed. */
  profileError: unknown;
  /** True until the first session and profile read settles. */
  initializing: boolean;
  area: Area;
}

/** The navigation guard both apps map onto their routers. */
export function whereTo({
  session,
  profile,
  profileError,
  initializing,
  area,
}: GuardInput): Destination {
  if (initializing) return 'wait';
  if (session && !profile && profileError) return 'error';
  if (session && !profile) return 'wait';
  if (!session || !profile) return area === 'auth' || area === 'onboarding' ? 'stay' : 'signIn';
  if (!profile.username) return area === 'onboarding' ? 'stay' : 'onboarding';
  return area === 'app' ? 'stay' : 'app';
}

/** Postgres's code for a unique violation. */
const UNIQUE_VIOLATION = '23505';
/** The index that keeps a Username unique, in any case (0053). */
const USERNAME_INDEX = 'profiles_username_lower_key';

/** Whether the database refused a profile change because another User holds the Username,
 *  in any case. */
export function isUsernameTaken(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === UNIQUE_VIOLATION &&
    'message' in error &&
    typeof error.message === 'string' &&
    error.message.includes(`"${USERNAME_INDEX}"`)
  );
}

/** A typed Username as the database stores it: it refuses spaces at either end (0053), so
 *  they go, with any other whitespace there. Compare, count and save this, not what was typed. */
export function storedUsername(typed: string): string {
  return typed.trim();
}

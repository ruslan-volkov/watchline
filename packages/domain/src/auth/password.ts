/** The shortest password the project accepts: `minimum_password_length` in
 *  `supabase/config.toml`. The sign-up forms hold their button until a password reaches it. */
export const MIN_PASSWORD_LENGTH = 6;

/** Whether the project would take `password` for its length. */
export function isLongEnoughPassword(password: string): boolean {
  return password.length >= MIN_PASSWORD_LENGTH;
}

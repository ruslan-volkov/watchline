/** Postgres's code for a unique violation. On a profile, only the Username is unique
 *  (case aside, 0053): the id is never updated. */
const UNIQUE_VIOLATION = '23505';

/** Whether the database refused a profile change because another User holds the Username,
 *  in any case. */
export function isUsernameTaken(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === UNIQUE_VIOLATION
  );
}

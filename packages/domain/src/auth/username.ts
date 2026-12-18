const POSTGRES_UNIQUE_VIOLATION = '23505';
const USERNAME_INDEX = 'profiles_username_lower_key';

export function isUsernameTaken(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === POSTGRES_UNIQUE_VIOLATION &&
    'message' in error &&
    typeof error.message === 'string' &&
    error.message.includes(`"${USERNAME_INDEX}"`)
  );
}

export function storedUsername(typed: string): string {
  return typed.trim();
}

const MIN_USERNAME_LENGTH = 2;
export const MAX_USERNAME_LENGTH = 24;

export function isLongEnoughUsername(username: string): boolean {
  return Array.from(username).length >= MIN_USERNAME_LENGTH;
}

import { isUsernameTaken } from '@watchline/domain';

export type UsernameErrorKey = 'shared:username.taken' | 'accountSetup.error.unknown';

export function usernameErrorKey(error: unknown): UsernameErrorKey {
  return isUsernameTaken(error) ? 'shared:username.taken' : 'accountSetup.error.unknown';
}

import type { Tables } from '../db';

export type PublicProfile = Pick<Tables<'profiles'>, 'id' | 'username' | 'avatar_url'>;

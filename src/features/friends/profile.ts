import type { Tables } from '@/types/db';

/** What any user may see of another: who they are and their avatar. */
export type PublicProfile = Pick<Tables<'profiles'>, 'id' | 'username' | 'avatar_url'>;

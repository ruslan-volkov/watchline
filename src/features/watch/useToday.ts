import { useAuth } from '@/contexts/AuthContext';
import { todayIn } from './today';

/** Today, YYYY-MM-DD, in the signed-in user's profile timezone (see todayIn). */
export function useToday(): string {
  const { profile } = useAuth();
  return todayIn(profile?.timezone, new Date());
}

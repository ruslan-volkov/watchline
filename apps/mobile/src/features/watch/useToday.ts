import { useSession } from '@/lib/clientContext';
import { todayIn } from '@watchline/domain';

/** Today, YYYY-MM-DD, in the signed-in user's profile timezone (see todayIn). */
export function useToday(): string {
  return todayIn(useSession()?.timeZone, new Date());
}

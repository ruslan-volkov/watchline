import { useNow, useSession } from '../clientContext';
import { todayIn } from '@watchline/domain';

export function useToday(): string {
  return todayIn(useSession()?.timeZone, useNow());
}

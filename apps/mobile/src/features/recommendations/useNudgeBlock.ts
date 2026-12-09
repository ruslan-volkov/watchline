import { useNow } from '@watchline/client';
import {
  type NudgeBlock,
  nudgeBlock,
} from '../../../../../supabase/functions/recommend-media/rules';

/** Why the sender can't Nudge this Recommendation right now, or `null` if they can. */
export function useNudgeBlock(rec: {
  nudge_count: number;
  last_nudged_at: string | null;
}): NudgeBlock | null {
  return nudgeBlock(rec, useNow().getTime());
}

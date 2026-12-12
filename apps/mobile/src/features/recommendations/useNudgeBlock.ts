import { useNow } from '@watchline/client';
import {
  type NudgeBlock,
  nudgeBlock,
} from '../../../../../supabase/functions/recommend-media/rules';

export function useNudgeBlock(rec: Parameters<typeof nudgeBlock>[0]): NudgeBlock | null {
  return nudgeBlock(rec, useNow().getTime());
}

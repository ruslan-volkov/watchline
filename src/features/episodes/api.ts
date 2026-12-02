import { supabase } from '@/lib/supabase';
import type { Tables } from '@/types/db';

export type EpisodeProgressRow = Tables<'episode_progress'>;

export async function fetchProgress(entryId: string): Promise<EpisodeProgressRow[]> {
  const { data, error } = await supabase
    .from('episode_progress')
    .select('*')
    .eq('entry_id', entryId);
  if (error) throw error;
  return data ?? [];
}

/** Progress rows for several entries in one round-trip (home carousel / library). */
export async function fetchProgressForEntries(entryIds: string[]): Promise<EpisodeProgressRow[]> {
  if (entryIds.length === 0) return [];
  const { data, error } = await supabase
    .from('episode_progress')
    .select('*')
    .in('entry_id', entryIds);
  if (error) throw error;
  return data ?? [];
}

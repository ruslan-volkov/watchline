import type { MutationMeta } from '@tanstack/react-query';
import { EntryError } from '@watchline/domain';

/**
 * A mutation's `meta` saying its caller reports its failures with its own alert, so the
 * app's global « Action impossible » alert must not show a second one. Set on a Track and a
 * Status change by hand (useTrack): every caller of those catches and names what failed.
 */
export const callerReportsFailures = { callerReportsFailures: true } as const;

/**
 * Whether the app's global alert reports this failed mutation. An EntryError is explained by
 * the screen that asked, with its reason; so is any failure of a mutation flagged with
 * `callerReportsFailures`. Every other failure gets the global alert, so a write without its
 * own error handling never fails silently.
 */
export function raisesGlobalAlert(error: unknown, meta: MutationMeta | undefined): boolean {
  if (error instanceof EntryError) return false;
  return meta?.callerReportsFailures !== true;
}

import type { MutationMeta } from '@tanstack/react-query';
import { EntryError } from '@watchline/domain';

export const callerReportsFailures = { callerReportsFailures: true } as const;

export function raisesGlobalAlert(error: unknown, meta: MutationMeta | undefined): boolean {
  if (error instanceof EntryError) return false;
  return meta?.callerReportsFailures !== true;
}

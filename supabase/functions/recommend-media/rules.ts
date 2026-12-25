export const MESSAGE_MAX_LENGTH = 140;
export const MAX_NUDGES = 3;
export const NUDGE_COOLDOWN_MS = 24 * 60 * 60 * 1000;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isUuid = (id: string): boolean => UUID.test(id);

export type NudgeBlock = 'cooldown' | 'limit';

export function nudgeBlock(
  rec: { nudge_count: number; last_nudged_at: string | null },
  now: number,
): NudgeBlock | null {
  if (rec.nudge_count >= MAX_NUDGES) return 'limit';
  if (rec.last_nudged_at && now - Date.parse(rec.last_nudged_at) < NUDGE_COOLDOWN_MS) {
    return 'cooldown';
  }
  return null;
}

export function cleanMessage(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  return raw.trim().slice(0, MESSAGE_MAX_LENGTH).trim() || null;
}

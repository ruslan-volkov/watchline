/**
 * PROTOTYPE — throwaway, do not ship. In-memory store for the celebration
 * prototype: the chosen variant, and burst events from AnimatedCheck to the host.
 */
import { useSyncExternalStore } from 'react';

export type CelebrationVariant = 'A' | 'B' | 'C' | 'D' | 'E' | 'F';

export const CELEBRATION_VARIANTS: { key: CelebrationVariant; name: string }[] = [
  { key: 'A', name: 'Gerbe de points' },
  { key: 'B', name: 'Confettis' },
  { key: 'C', name: 'Rebond seul' },
  { key: 'D', name: 'Onde' },
  { key: 'E', name: 'Étoiles' },
  { key: 'F', name: 'Confettis allégés' },
];

// ── Variant store (in memory) ─────────────────────────────────────────────
let current: CelebrationVariant = 'A';
const variantListeners = new Set<() => void>();

function subscribeVariant(cb: () => void) {
  variantListeners.add(cb);
  return () => variantListeners.delete(cb);
}

export function useCelebrationVariant(): CelebrationVariant {
  return useSyncExternalStore(subscribeVariant, () => current);
}

export function setVariant(v: CelebrationVariant) {
  current = v;
  for (const cb of variantListeners) cb();
}

// ── Burst events: the check reports its window position, the host draws ──
export interface Burst {
  id: number;
  x: number;
  y: number;
  variant: CelebrationVariant;
}
let nextId = 0;
export const burstListeners = new Set<(b: Burst) => void>();

/** Fire the current variant's effect centred on window point (x, y). */
export function celebrate(x: number, y: number) {
  if (current === 'C') return; // bounce only, drawn by the check itself
  const b = { id: nextId++, x, y, variant: current };
  for (const cb of burstListeners) cb(b);
}

export function late(due: Date, save: (at: Date) => void) {
  const isLate = due < new Date();
  const onPress = () => save(new Date());
  const elapsed = () => Date.now() - due.getTime();
  return { isLate, onPress, elapsed };
}

export function hiddenInADefault(isLate = (due: Date) => due < new Date()) {
  return isLate;
}

const systemClock = () => new Date();
const utcToday = () => new Date().toISOString().slice(0, 10);

export function injected(now: () => Date = () => new Date(), at = Date.now(), clock = systemClock) {
  return { now, at, clock, today: utcToday };
}

export function injectedByName({ now = () => new Date(), today = String(new Date()) } = {}) {
  return { now, today, parsed: new Date('2026-12-25') };
}

export const written = {
  // biome-ignore lint/plugin/no-clock-read: only written down
  seen_at: new Date().toISOString(),
};

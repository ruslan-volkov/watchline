/**
 * Today on the device, YYYY-MM-DD: the same day the screens' date labels use, and the
 * one every screen hands seriesProgress. #62 moves this to the profile's timezone along
 * with the Mark dates.
 */
export function deviceToday(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

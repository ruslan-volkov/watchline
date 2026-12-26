const sharedClock = /_private_now\.sql$/;
const longForm = /current_setting\(\s*'app\.now'/;

export type Migration = { path: string; content: string };

export function writesOutTheClock(migrations: Migration[]): string[] {
  const inOrder = [...migrations].sort((a, b) => a.path.localeCompare(b.path));
  const shared = inOrder.findIndex(({ path }) => sharedClock.test(path));
  return inOrder
    .slice(shared + 1)
    .filter(({ content }) => longForm.test(content))
    .map(({ path }) => path);
}

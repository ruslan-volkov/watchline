import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { writesOutTheClock } from './sqlClock';

const directory = join(__dirname, '..', 'supabase', 'migrations');
const shipped = readdirSync(directory).map((path) => ({
  path,
  content: readFileSync(join(directory, path), 'utf8'),
}));
const contentOf = (name: string) => shipped.find(({ path }) => path.endsWith(name))?.content ?? '';

describe('the SQL clock', () => {
  it('is private.now() in every migration that comes after it', () => {
    expect(writesOutTheClock(shipped)).toEqual([]);
  });

  it('is caught when a new migration writes it out, as 0063_analytics_erasures did', () => {
    const copy = { path: '9999_copy.sql', content: contentOf('_analytics_erasures.sql') };

    expect(writesOutTheClock([...shipped, copy])).toEqual(['9999_copy.sql']);
  });
});

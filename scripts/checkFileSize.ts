import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { isChecked, oversizedFiles } from './fileSize';

const given = process.argv.slice(2);
const paths =
  given.length > 0
    ? given
    : execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean);

const files = paths
  .filter((path) => isChecked(path) && existsSync(path))
  .map((path) => ({ path, content: readFileSync(path, 'utf8') }));

const oversized = oversizedFiles(files);

if (oversized.length > 0) {
  console.error('Over the 5000-token file limit (characters ÷ 4), split these:');
  for (const file of oversized) console.error(`  ${file.path}: ~${file.tokens} tokens`);
  process.exit(1);
}

import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import {
  type Allowed,
  copiedFunctions,
  type Holder,
  isChecked,
  newCopies,
  withoutGoneCopies,
} from './functionCopies';

const baselinePath = 'scripts/function-copies-baseline.json';
const usage = `Fails when a function is copied into a second file, except the copies in ${baselinePath}.
  npx tsx scripts/checkCopies.ts            every tracked file (CI, \`npm run check\`)
  npx tsx scripts/checkCopies.ts <files>    only new copies in the given files (pre-commit)
  npx tsx scripts/checkCopies.ts --update   drop the copies that are gone from the baseline`;

const args = process.argv.slice(2);
const flag = args.find((arg) => arg.startsWith('--'));
if (flag && flag !== '--update') {
  console.log(usage);
  process.exit(flag === '--help' ? 0 : 1);
}
const given = flag ? [] : args;

const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' })
  .split('\0')
  .filter((path) => isChecked(path) && existsSync(path))
  .map((path) => ({ path, content: readFileSync(path, 'utf8') }));
const allowed: Allowed[] = JSON.parse(readFileSync(baselinePath, 'utf8'));
const copied = copiedFunctions(files);

const onMaster = (path: string) => {
  const shown = spawnSync('git', ['show', `origin/master:${path}`], { encoding: 'utf8' });
  return shown.status === 0 ? shown.stdout : null;
};

const inScope = ({ path }: Holder) => given.length === 0 || given.includes(path);
const added = newCopies(copied, allowed, onMaster).filter(({ copies, original }) =>
  [...copies, original].some(inScope),
);
if (added.length > 0) {
  console.error('This function already exists. Import the original, and delete the copy:');
  for (const { copies, original } of added) {
    for (const { path, line, name } of copies) console.error(`  ${path}:${line} ${name}`);
    console.error(`    original: ${original.name} in ${original.path}:${original.line}`);
  }
  console.error(
    'If the original is private to a screen, a test or an app, first move it to a file both can import: packages/, supabase/functions/_shared/, or a fake*.ts beside the tests.',
  );
}

const kept = withoutGoneCopies(copied, allowed);
const gone = JSON.stringify(kept) !== JSON.stringify(allowed);
if (flag === '--update') {
  writeFileSync(baselinePath, `${JSON.stringify(kept, null, 2)}\n`);
  execFileSync('node_modules/.bin/biome', ['format', '--write', baselinePath], { stdio: 'ignore' });
} else if (gone && given.length === 0) {
  console.error(
    `${baselinePath} allows copies that are gone. Lock it in: npm run check:copies -- --update`,
  );
}
if (added.length > 0 || (gone && !flag && given.length === 0)) process.exit(1);

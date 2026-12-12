import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import {
  type Baseline,
  findComments,
  isChecked,
  loosened,
  lowered,
  overBaseline,
} from './comments';

const baselinePath = 'scripts/comments-baseline.json';
const usage = `Holds every file to its comment count in ${baselinePath}, which may only go down.
  npx tsx scripts/checkComments.ts              every tracked file (CI, \`npm run check\`)
  npx tsx scripts/checkComments.ts <files>      only the given files may not go up (pre-commit)
  npx tsx scripts/checkComments.ts --list [paths]  print each counted comment
  npx tsx scripts/checkComments.ts --update     lower the baseline to the current counts`;

const args = process.argv.slice(2);
const flag = args[0]?.startsWith('--') ? args[0] : undefined;
const paths = flag ? args.slice(1) : args;
const baseline: Baseline = JSON.parse(readFileSync(baselinePath, 'utf8'));

const trackedFiles = () =>
  execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean);

const checkedFiles = (candidates: string[]) =>
  candidates.filter((path) => isChecked(path) && existsSync(path));

const commentsIn = (path: string) => findComments(path, readFileSync(path, 'utf8'));

const countsOf = (files: string[]): Baseline =>
  Object.fromEntries(
    files.map((path) => [path, commentsIn(path).length] as const).filter(([, count]) => count > 0),
  );

const sorted = (counts: Baseline): Baseline =>
  Object.fromEntries(Object.entries(counts).sort(([a], [b]) => a.localeCompare(b)));

function reportOver(counts: Baseline): boolean {
  const over = overBaseline(counts, baseline);
  if (over.length === 0) return false;
  console.error('Comments are not added to this codebase. Name it, or write an ADR or an issue:');
  for (const file of over) console.error(`  ${file.path}: ${file.count} (allowed ${file.allowed})`);
  return true;
}

if (flag === '--help') {
  console.log(usage);
} else if (flag === '--list') {
  const inScope = (path: string) =>
    paths.length === 0
      ? path in baseline
      : paths.some((given) => path === given || path.startsWith(`${given.replace(/\/$/, '')}/`));
  for (const path of checkedFiles(trackedFiles()).filter(inScope)) {
    for (const comment of commentsIn(path))
      console.log(`${path}:${comment.line}\n${comment.text}\n`);
  }
} else if (flag === '--update') {
  const counts = countsOf(checkedFiles(trackedFiles()));
  writeFileSync(baselinePath, `${JSON.stringify(sorted(lowered(counts, baseline)), null, 2)}\n`);
  if (reportOver(counts)) process.exit(1);
} else if (flag) {
  console.error(usage);
  process.exit(1);
} else if (paths.length > 0) {
  if (reportOver(countsOf(checkedFiles(paths)))) process.exit(1);
} else {
  const counts = countsOf(checkedFiles(trackedFiles()));
  const over = reportOver(counts);
  const loose = loosened(counts, baseline);
  if (loose.length > 0) {
    console.error(
      `Fewer comments than ${baselinePath} allows. Lock it in: npm run check:comments -- --update`,
    );
    for (const file of loose)
      console.error(`  ${file.path}: ${file.count} (allowed ${file.allowed})`);
  }
  if (over || loose.length > 0) process.exit(1);
}

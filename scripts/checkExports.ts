import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { checkExports, isChecked, type WaitingExport } from './exports';

const waiting: WaitingExport[] = [
  { packageName: '@watchline/client', name: 'useFeedbackForm', issues: [426, 428] },
];

const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' })
  .split('\0')
  .filter((path) => isChecked(path) && existsSync(path))
  .map((path) => ({ path, content: readFileSync(path, 'utf8') }));

const { unused, staleWaiting, bypassed } = checkExports(files, waiting);

if (unused.length > 0) {
  console.error('Exported from a package, but only tests or fakes import it, or nothing does:');
  for (const { path, name } of unused) console.error(`  ${path}: ${name}`);
  console.error(
    [
      'Remove each from the entry point. If nothing in the package calls it either, delete it.',
      'A test in the package imports it from the file beside it. A test elsewhere uses a public function.',
      'If an open issue will use it, add it to `waiting` in scripts/checkExports.ts with that issue.',
    ].join('\n'),
  );
}
if (staleWaiting.length > 0) {
  console.error(
    'Listed in `waiting` in scripts/checkExports.ts, but now used or no longer exported. Remove the entry:',
  );
  for (const { packageName, name, issues } of staleWaiting)
    console.error(`  ${packageName}: ${name} (${issues.map((issue) => `#${issue}`).join(', ')})`);
}
if (bypassed.length > 0) {
  console.error('Public, but a test imports it by relative path. Import it from the package:');
  for (const { path, name, packageName } of bypassed)
    console.error(`  ${path}: ${name} from '${packageName}'`);
}
if (unused.length > 0 || staleWaiting.length > 0 || bypassed.length > 0) process.exit(1);

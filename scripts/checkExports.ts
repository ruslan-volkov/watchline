import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { checkExports, isChecked } from './exports';

const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' })
  .split('\0')
  .filter((path) => isChecked(path) && existsSync(path))
  .map((path) => ({ path, content: readFileSync(path, 'utf8') }));

const { unused, bypassed } = checkExports(files);

if (unused.length > 0) {
  console.error('Exported from a package, but nothing imports it. Remove it from the entry point:');
  for (const { path, name } of unused) console.error(`  ${path}: ${name}`);
}
if (bypassed.length > 0) {
  console.error('Public, but a test imports it by relative path. Import it from the package:');
  for (const { path, name, packageName } of bypassed)
    console.error(`  ${path}: ${name} from '${packageName}'`);
}
if (unused.length > 0 || bypassed.length > 0) process.exit(1);

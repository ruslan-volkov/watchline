import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { numberedDirectories, sharedNumbers } from './sharedNumbers';

const paths = numberedDirectories.flatMap((directory) =>
  readdirSync(directory)
    .sort()
    .map((name) => `${directory}/${name}`),
);

const master = spawnSync(
  'git',
  ['ls-tree', '-r', '--name-only', 'origin/master', '--', ...numberedDirectories],
  { encoding: 'utf8' },
);
const onMaster = master.status === 0 ? master.stdout.split('\n').filter(Boolean) : [];

const clashes = sharedNumbers({ paths, onMaster });

for (const { paths, renames } of clashes) {
  console.error(`These files share a number:\n${paths.map((path) => `  ${path}`).join('\n')}`);
  if (renames.length > 0) {
    console.error('Renumber the one that is not on origin/master:');
    for (const { from, to } of renames) console.error(`  git mv ${from} ${to}`);
  } else {
    console.error('Renumber the one merged last, or not merged yet, to the next free number.');
  }
}

if (clashes.length > 0) {
  console.error(
    'Then update what cites the old number. If your branch adds later numbers too, move them all up in the same order.',
  );
  process.exit(1);
}

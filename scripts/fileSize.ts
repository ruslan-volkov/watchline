// The 5000-token file limit of CODING_STANDARDS.md, estimated as characters ÷ 4.
// Run it with `npm run check:size` (every tracked file) or `npx tsx scripts/checkFileSize.ts <files>`.

const tokenLimit = 5000;

// The code agents read. Prose (.md) and data (.json) are left out.
const checkedExtensions = ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.sql', '.yml', '.yaml'];

// Generated files: nobody reads or edits them by hand.
const excludedPaths = [
  'packages/domain/src/db.ts', // `npm run db:types`
];

// GitHub workflows. Splitting one is not a move: a reusable workflow brings its
// own inputs, secrets, permissions and runs, so a split would change how the
// workflow behaves just to meet a size. Most of their length is the comments
// that explain them.
const excludedDirectories = ['.github/workflows/'];

export type File = { path: string; content: string };
export type OversizedFile = { path: string; tokens: number };

export function isChecked(path: string): boolean {
  return (
    checkedExtensions.some((extension) => path.endsWith(extension)) &&
    !excludedPaths.includes(path) &&
    !excludedDirectories.some((directory) => path.startsWith(directory))
  );
}

export function oversizedFiles(files: File[]): OversizedFile[] {
  return files
    .filter((file) => isChecked(file.path))
    .map((file) => ({ path: file.path, tokens: Math.ceil(file.content.length / 4) }))
    .filter((file) => file.tokens > tokenLimit);
}

const tokenLimit = 5000;

const checkedExtensions = ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.sql', '.yml', '.yaml'];

const generatedPaths = ['packages/domain/src/db.ts'];

const exemptDirectories = ['.github/workflows/', '.claude/skills/'];

export type File = { path: string; content: string };
export type OversizedFile = { path: string; tokens: number };

export function isChecked(path: string): boolean {
  return (
    checkedExtensions.some((extension) => path.endsWith(extension)) &&
    !generatedPaths.includes(path) &&
    !exemptDirectories.some((directory) => path.startsWith(directory))
  );
}

export function oversizedFiles(files: File[]): OversizedFile[] {
  return files
    .filter((file) => isChecked(file.path))
    .map((file) => ({ path: file.path, tokens: Math.ceil(file.content.length / 4) }))
    .filter((file) => file.tokens > tokenLimit);
}

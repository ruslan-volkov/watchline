export const numberedDirectories = ['docs/adr', 'supabase/migrations'];

export type Clash = { paths: string[]; renames: { from: string; to: string }[] };

type NumberedFile = { path: string; directory: string; number: string; rest: string };

function numberedFile(path: string): NumberedFile[] {
  const match = /^(.+)\/(\d{4})([-_][^/]+)$/.exec(path);
  if (!match) return [];
  const [, directory, number, rest] = match;
  return numberedDirectories.includes(directory) ? [{ path, directory, number, rest }] : [];
}

export function sharedNumbers({ paths, onMaster }: Record<'paths' | 'onMaster', string[]>) {
  return numberedDirectories.flatMap((directory): Clash[] => {
    const inDirectory = (file: NumberedFile) => file.directory === directory;
    const files = paths.flatMap(numberedFile).filter(inDirectory);
    const taken = [...files, ...onMaster.flatMap(numberedFile).filter(inDirectory)];
    let highest = Math.max(0, ...taken.map((file) => Number(file.number)));

    return [...Map.groupBy(files, (file) => file.number).values()]
      .filter((sharing) => sharing.length > 1)
      .map((sharing) => {
        const added = sharing.filter((file) => !onMaster.includes(file.path));
        const masterHoldsOne = added.length < sharing.length;
        return {
          paths: sharing.map((file) => file.path),
          renames: (masterHoldsOne ? added : []).map(({ path, rest }) => {
            highest += 1;
            return { from: path, to: `${directory}/${String(highest).padStart(4, '0')}${rest}` };
          }),
        };
      });
  });
}

// The mutation score of a Stryker report, overall and per package, as Markdown for the
// weekly mutation workflow's job summary. Run it with `npx tsx scripts/writeMutationSummary.ts`.

export type MutationReport = { files: Record<string, { mutants: { status: string }[] }> };

type Counts = { Killed: number; Timeout: number; Survived: number; NoCoverage: number };

const noCounts = (): Counts => ({ Killed: 0, Timeout: 0, Survived: 0, NoCoverage: 0 });

// Stryker's score: detected mutants over valid ones. Errors and ignored mutants don't count.
function score(counts: Counts): string {
  const detected = counts.Killed + counts.Timeout;
  const valid = detected + counts.Survived + counts.NoCoverage;
  return valid === 0 ? 'n/a' : `${((100 * detected) / valid).toFixed(2)}%`;
}

function packageOf(path: string): string {
  return path.match(/^packages\/([^/]+)\//)?.[1] ?? path;
}

export function mutationSummary(report: MutationReport): string {
  const overall = noCounts();
  const byPackage = new Map<string, Counts>();
  for (const [path, file] of Object.entries(report.files)) {
    const name = packageOf(path);
    const counts = byPackage.get(name) ?? noCounts();
    byPackage.set(name, counts);
    for (const { status } of file.mutants) {
      if (status in counts) {
        counts[status as keyof Counts] += 1;
        overall[status as keyof Counts] += 1;
      }
    }
  }

  const rows = [...byPackage.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(
      ([name, c]) =>
        `| ${name} | ${score(c)} | ${c.Killed} | ${c.Timeout} | ${c.Survived} | ${c.NoCoverage} |`,
    );

  return [
    `## Mutation score: ${score(overall)}`,
    '',
    '| Package | Score | Killed | Timeout | Survived | No coverage |',
    '| --- | --- | --- | --- | --- | --- |',
    ...rows,
    '',
  ].join('\n');
}

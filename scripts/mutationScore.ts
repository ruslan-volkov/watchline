// The mutation score of a Stryker report, overall and per package, as Markdown for the
// weekly mutation workflow's job summary. Run it with `npx tsx scripts/writeMutationSummary.ts`.

export type MutationReport = { files: Record<string, { mutants: { status: string }[] }> };

// The statuses the summary counts, in column order, with their column headings.
const columns = [
  { status: 'Killed', heading: 'Killed' },
  { status: 'Timeout', heading: 'Timeout' },
  { status: 'Survived', heading: 'Survived' },
  { status: 'NoCoverage', heading: 'No coverage' },
] as const;

type Status = (typeof columns)[number]['status'];
type Counts = Record<Status, number>;

const noCounts = (): Counts => ({ Killed: 0, Timeout: 0, Survived: 0, NoCoverage: 0 });

function isCounted(status: string): status is Status {
  return columns.some((column) => column.status === status);
}

const tableRow = (cells: (string | number)[]): string => `| ${cells.join(' | ')} |`;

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
      if (isCounted(status)) {
        counts[status] += 1;
        overall[status] += 1;
      }
    }
  }

  const rows = [...byPackage.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, counts]) =>
      tableRow([name, score(counts), ...columns.map((column) => counts[column.status])]),
    );
  const headings = ['Package', 'Score', ...columns.map((column) => column.heading)];

  return [
    `## Mutation score: ${score(overall)}`,
    '',
    tableRow(headings),
    tableRow(headings.map(() => '---')),
    ...rows,
    '',
  ].join('\n');
}

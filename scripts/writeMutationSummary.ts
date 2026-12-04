// Prints the mutation score of `reports/mutation/mutation.json`, overall and per package, as
// Markdown. The mutation workflow appends it to the job summary:
//   npx tsx scripts/writeMutationSummary.ts >> "$GITHUB_STEP_SUMMARY"

import { existsSync, readFileSync } from 'node:fs';
import { mutationSummary } from './mutationScore';

const reportPath = 'reports/mutation/mutation.json';

if (!existsSync(reportPath)) {
  console.log(`## Mutation score: no report\n\nStryker wrote no \`${reportPath}\`.\n`);
} else {
  console.log(mutationSummary(JSON.parse(readFileSync(reportPath, 'utf8'))));
}

import { existsSync, readFileSync } from 'node:fs';
import { mutationSummary } from './mutationScore';

const reportPath = 'reports/mutation/mutation.json';

if (!existsSync(reportPath)) {
  console.log(`## Mutation score: no report\n\nStryker wrote no \`${reportPath}\`.\n`);
} else {
  console.log(mutationSummary(JSON.parse(readFileSync(reportPath, 'utf8'))));
}

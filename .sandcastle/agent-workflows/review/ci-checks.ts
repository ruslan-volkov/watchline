import { parse } from 'yaml';

export interface Check {
  name: string;
  command: string;
}

interface Workflow {
  jobs?: Record<string, { steps?: { name?: string; run?: string }[] } | undefined>;
}

const setupCommand = /^(npm ci|supabase start)\b/;
const rebuildDatabase: Check = {
  name: 'Rebuild the database from its migrations',
  command: 'supabase db reset',
};

const checksOf = (workflow: Workflow, job: string): Check[] => {
  const checks = (workflow.jobs?.[job]?.steps ?? []).flatMap(({ name, run }) =>
    run === undefined || setupCommand.test(run)
      ? []
      : [{ name: name ?? run.trim(), command: run.trim() }],
  );
  if (checks.length === 0) throw new Error(`ci.yml has no "${job}" job with commands to run.`);
  return checks;
};

export const ciChecks = (ciYaml: string, { database }: { database: boolean }): Check[] => {
  const workflow: Workflow = parse(ciYaml);
  return [
    ...checksOf(workflow, 'check'),
    ...(database ? [rebuildDatabase, ...checksOf(workflow, 'database')] : []),
  ];
};

export const touchesDatabase = (changedPaths: string[]): boolean =>
  changedPaths.some(
    (path) => path.startsWith('supabase/') && !path.startsWith('supabase/functions/'),
  );

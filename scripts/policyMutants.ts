export type Policy = {
  table: string;
  name: string;
  permissive: boolean;
  using: string | null;
  check: string | null;
  reachable: boolean;
};

export type PolicyMutant = { id: string; table: string; sql: string };

export type MutantResult = { id: string; noticedBy: string | undefined };

export type Allowlist = Record<string, string>;

export const overlappingPolicies: Allowlist = {};

export const policiesQuery = `
  select coalesce(json_agg(row_to_json(found) order by found."table", found.name), '[]')
  from (
    select
      format('%I.%I', n.nspname, c.relname) as "table",
      quote_ident(p.polname) as name,
      p.polpermissive as permissive,
      pg_get_expr(p.polqual, p.polrelid) as "using",
      pg_get_expr(p.polwithcheck, p.polrelid) as "check",
      exists (
        select 1
        from (values ('anon'), ('authenticated')) as caller (role)
        cross join (values ('r', 'SELECT'), ('a', 'INSERT'), ('w', 'UPDATE'), ('d', 'DELETE'))
          as command (code, privilege)
        where (0 = any (p.polroles) or caller.role::regrole = any (p.polroles))
          and p.polcmd::text in ('*', command.code)
          and case command.privilege
                when 'DELETE' then has_table_privilege(caller.role, c.oid, 'DELETE')
                else has_any_column_privilege(caller.role, c.oid, command.privilege)
              end
      ) as reachable
    from pg_policy p
    join pg_class c on c.oid = p.polrelid
    join pg_namespace n on n.oid = c.relnamespace
    where not exists (
      select 1 from pg_depend d
      where d.classid = 'pg_class'::regclass and d.objid = c.oid and d.deptype = 'e'
    )
  ) found`;

const label = ({ table, name }: Policy): string => `${table} ${name}`;

function openedClauses({ using, check }: Policy): string | undefined {
  const clauses = [
    { keyword: 'using', condition: using },
    { keyword: 'with check', condition: check },
  ].filter(({ condition }) => condition !== null);
  if (clauses.every(({ condition }) => condition === 'true')) return undefined;
  return clauses.map(({ keyword }) => `${keyword} (true)`).join(' ');
}

export function mutantsOf(policies: Policy[]): PolicyMutant[] {
  return policies
    .filter((policy) => policy.reachable)
    .flatMap((policy) => {
      const { table, name } = policy;
      const removed = {
        id: `${label(policy)}: removed`,
        table,
        sql: `drop policy ${name} on ${table}`,
      };
      const opened = policy.permissive ? openedClauses(policy) : undefined;
      if (!opened) return [removed];
      return [
        removed,
        {
          id: `${label(policy)}: condition replaced by true`,
          table,
          sql: `alter policy ${name} on ${table} ${opened}`,
        },
      ];
    });
}

export function testFileFails({ exitCode, output }: { exitCode: number; output: string }): boolean {
  if (exitCode !== 0 && exitCode !== 3) {
    throw new Error(`psql could not run the test file (exit code ${exitCode}):\n${output}`);
  }
  return exitCode === 3 || /^(not ok|# Looks like you)/m.test(output);
}

const section = (heading: string, lines: string[]): string[] =>
  lines.length === 0 ? [] : [heading, ...lines.map((line) => `  ${line}`), ''];

export function policyReport({
  policies,
  results,
  allowlist,
}: {
  policies: Policy[];
  results: MutantResult[];
  allowlist: Allowlist;
}): { passed: boolean; text: string } {
  const unnoticed = results.filter((result) => !result.noticedBy).map((result) => result.id);
  const gaps = unnoticed.filter((id) => !Object.hasOwn(allowlist, id));
  const staleEntries = Object.keys(allowlist).filter((id) => !unnoticed.includes(id));
  const passed = results.length > 0 && gaps.length === 0 && staleEntries.length === 0;

  return {
    passed,
    text: [
      ...section(
        'No test notices these changes. Add a pgTAP test in supabase/tests/database that fails under each:',
        gaps,
      ),
      ...section(
        'No longer needed in overlappingPolicies (scripts/policyMutants.ts), remove:',
        staleEntries,
      ),
      ...section(
        'Allowed to go unnoticed:',
        unnoticed
          .filter((id) => Object.hasOwn(allowlist, id))
          .map((id) => `${id} (${allowlist[id]})`),
      ),
      ...section(
        'Not tried, because neither anon nor authenticated holds the grant the policy filters:',
        policies.filter((policy) => !policy.reachable).map(label),
      ),
      `${passed ? 'PASS' : 'FAIL'}: tests notice ${results.length - unnoticed.length} of ${results.length} policy changes.`,
    ].join('\n'),
  };
}

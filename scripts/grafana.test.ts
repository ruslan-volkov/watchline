import { readFileSync } from 'node:fs';
import path from 'node:path';

type Target = { expr?: string };
type Panel = { targets?: Target[]; panels?: Panel[] };
type Variable = { name: string; regex?: string; query?: { query: string } | string };
type Dashboard = { panels: Panel[]; templating: { list: Variable[] } };

type RuleQuery = { datasourceUid: string; model: { expr?: string } };
type Rule = { title: string; noDataState: string; data: RuleQuery[] };
type RuleGroup = { name: string; interval: string; rules: Rule[] };

const grafana = path.join(__dirname, '..', 'supabase', 'grafana');
const read = <T>(file: string): T => JSON.parse(readFileSync(path.join(grafana, file), 'utf8'));

const dashboard = read<Dashboard>('dashboard.json');
const groups = read<{ groups: RuleGroup[] }>('alert-rules.json').groups;
const rules = groups.flatMap((group) => group.rules);

const expressions = (panels: Panel[]): string[] =>
  panels.flatMap((panel) => [
    ...(panel.targets ?? []).flatMap((target) => (target.expr ? [target.expr] : [])),
    ...expressions(panel.panels ?? []),
  ]);

const promQueries = (rule: Rule): string[] =>
  rule.data.flatMap((query) =>
    query.datasourceUid === 'grafanacloud-prom' && query.model.expr ? [query.model.expr] : [],
  );

describe('the saved Grafana dashboard', () => {
  const variable = (name: string) => dashboard.templating.list.find((v) => v.name === name);

  it('offers the production and staging scrape jobs', () => {
    const regex = new RegExp(variable('job')?.regex?.slice(1, -1) ?? '^$');

    expect(['supabase_production', 'supabase_staging'].filter((job) => regex.test(job))).toEqual([
      'supabase_production',
      'supabase_staging',
    ]);
  });

  it('lists only the chosen job’s projects', () => {
    expect(variable('project')?.query).toEqual(
      expect.objectContaining({ query: expect.stringContaining('job="$job"') }),
    );
  });

  it('reads every panel from the chosen job', () => {
    const all = expressions(dashboard.panels);

    expect(all.length).toBeGreaterThan(0);
    expect(all.filter((expr) => !expr.includes('job="$job"'))).toEqual([]);
  });
});

describe('the exported Grafana alert rules', () => {
  it('are the six rules', () => {
    expect(rules.map((rule) => rule.title).sort()).toEqual([
      'CPU above 80%',
      'Connections above 48',
      'Database down',
      'Database size above 400 MB',
      'Memory under 10%',
      'Scrape stopped',
    ]);
  });

  it('read production’s job only', () => {
    const selectors = rules
      .flatMap(promQueries)
      .flatMap((expr) => [...expr.matchAll(/\{([^}]*)\}/g)].map((match) => match[1]));

    expect(selectors.length).toBeGreaterThanOrEqual(rules.length);
    expect(selectors.filter((selector) => !selector.includes('job="supabase_production"'))).toEqual(
      [],
    );
  });

  it('treat no data as a problem only for the scrape-stopped rule', () => {
    expect(
      rules.filter((rule) => rule.noDataState === 'Alerting').map((rule) => rule.title),
    ).toEqual(['Scrape stopped']);
  });

  it('check database size every 5 minutes', () => {
    const group = groups.find((g) =>
      g.rules.some((rule) => rule.title.startsWith('Database size')),
    );

    expect(group?.interval).toBe('5m');
  });
});

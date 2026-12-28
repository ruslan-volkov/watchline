import { parse } from 'yaml';

type SourceFile = { path: string; content: string };
export type ToolVersion = { tool: string; version: string; path: string };

export const exactVersion = /^\d+\.\d+\.\d+$/;

const installActions = [
  { tool: 'supabase', action: /^supabase\/setup-cli@/, input: 'version' },
  { tool: 'deno', action: /^denoland\/setup-deno@/, input: 'deno-version' },
  { tool: 'hog', action: /^PostHog\/(?:upload-source-maps|setup-hog)@/i, input: 'hog-version' },
];

const variableVersion = /\b(SUPABASE|DENO|HOG)(?:_CLI)?_VERSION(?:=|:\s*)["']?(\d[\w.-]*)/g;
const packageVersion = /(?<![\w@/.-])(supabase|deno|hog)@v?(\d[\w.-]*)/g;
const dependencyVersion = /"(supabase|deno|hog)":\s*"([~^]?\d[\w.-]*)"/g;

export const isChecked = (path: string) =>
  /^\.github\/.+\.ya?ml$|\.sh$|(?:^|\/)package\.json$/.test(path);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

function installedByActions(node: unknown): Omit<ToolVersion, 'path'>[] {
  if (!isRecord(node)) return [];
  const nested = Object.values(node).flatMap(installedByActions);
  const { uses, with: inputs } = node;
  if (typeof uses !== 'string') return nested;
  const own = installActions
    .filter(({ action }) => action.test(uses))
    .map(({ tool, input }) => ({
      tool,
      version: String((isRecord(inputs) && inputs[input]) || 'no version'),
    }));
  return [...own, ...nested];
}

const writtenInText = (content: string) =>
  [variableVersion, packageVersion, dependencyVersion]
    .flatMap((pattern) => [...content.matchAll(pattern)])
    .map(([, tool, version]) => ({ tool: tool.toLowerCase(), version }));

export function toolVersions(files: SourceFile[]): ToolVersion[] {
  return files.flatMap(({ path, content }) => {
    const fromActions = /\.ya?ml$/.test(path) ? installedByActions(parse(content)) : [];
    return [...fromActions, ...writtenInText(content)].map((found) => ({ ...found, path }));
  });
}

export function disagreements(found: ToolVersion[]): string[] {
  return [...Map.groupBy(found, ({ tool }) => tool)].flatMap(([tool, copies]) => {
    const versions = [...Map.groupBy(copies, ({ version }) => version)];
    if (versions.length === 1) return [];
    return versions
      .sort(([, a], [, b]) => a.length - b.length)
      .map(
        ([version, holders]) =>
          `${tool} ${version}: ${[...new Set(holders.map(({ path }) => path))].join(', ')}`,
      );
  });
}

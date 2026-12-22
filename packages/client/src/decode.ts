import * as v from 'valibot';

type Issue = v.BaseIssue<unknown>;

const OBJECTS = ['object', 'loose_object', 'strict_object'];

function pathOf(issue: Issue): string {
  const keys = (issue.path ?? []).map((item) =>
    typeof item.key === 'number' ? `[${item.key}]` : `.${String(item.key)}`,
  );
  const path = keys.join('').replace(/^\./, '');
  return path || 'reply';
}

function problemOf(issue: Issue): string {
  const missingKey =
    issue.kind === 'schema' && OBJECTS.includes(issue.type) && issue.input === undefined;
  if (missingKey) return 'missing';
  return `expected ${issue.expected ?? issue.type}`;
}

export function decode<S extends v.GenericSchema>(
  schema: S,
  reply: unknown,
  fail: (problem: string) => Error,
): v.InferOutput<S> {
  const result = v.safeParse(schema, reply, { abortEarly: true });
  if (result.success) return result.output;
  const [issue] = result.issues;
  throw fail(`${pathOf(issue)}: ${problemOf(issue)}`);
}

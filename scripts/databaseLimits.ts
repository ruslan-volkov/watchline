type Migration = { path: string; sql: string };
type Bounds = { min: number; max: number };
export type ColumnLength = Bounds & { path: string };

const tableStatement =
  /^\s*(?:create\s+table(?:\s+if\s+not\s+exists)?|alter\s+table(?:\s+if\s+exists)?(?:\s+only)?)\s+([\w.]+)/i;
const droppedConstraint = /drop\s+constraint\s+(?:if\s+exists\s+)?(\w+)/gi;
const checkOpening = /(?:constraint\s+(\w+)\s+)?check\s*\(/gi;

const statementsOf = (sql: string) => sql.replace(/--.*$/gm, '').split(';');

function boundsAfter(condition: string, where: string): Bounds {
  const between = /^\s*between\s+(\d+)\s+and\s+(\d+)/i.exec(condition);
  if (between) return { min: Number(between[1]), max: Number(between[2]) };
  const atMost = /^\s*<=\s*(\d+)/.exec(condition);
  if (atMost) return { min: 0, max: Number(atMost[1]) };
  throw new Error(
    `${where} limits its length in a form scripts/databaseLimits.ts can't read. Write "between a and b" or "<= n", or teach it the new form.`,
  );
}

export function columnLength(migrations: Migration[], table: string, column: string): ColumnLength {
  const lengthCall = new RegExp(`\\b(?:char_|character_)?length\\(\\s*${column}\\s*\\)`, 'gi');
  const limits = new Map<string, ColumnLength>();

  for (const { path, sql } of migrations) {
    for (const statement of statementsOf(sql)) {
      const named = tableStatement.exec(statement)?.[1]?.toLowerCase();
      if (named !== table && `public.${named}` !== table) continue;

      for (const [, constraint] of statement.matchAll(droppedConstraint)) limits.delete(constraint);

      for (const call of statement.matchAll(lengthCall)) {
        const check = [...statement.slice(0, call.index).matchAll(checkOpening)].at(-1);
        const constraint = check?.[1] ?? `${table.split('.').at(-1)}_${column}_check`;
        const condition = statement.slice(call.index + call[0].length);
        limits.set(constraint, { ...boundsAfter(condition, `${path}: ${table}.${column}`), path });
      }
    }
  }

  const [limit, ...others] = limits.values();
  if (!limit || others.length > 0)
    throw new Error(
      `Expected one length check on ${table}.${column} in supabase/migrations, found ${limits.size}.`,
    );
  return limit;
}

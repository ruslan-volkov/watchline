import ts from 'typescript';

type SourceFile = { path: string; content: string };
type Enums = Readonly<Record<string, readonly string[]>>;
type KeptCopy = { path: string; name: string; enumName: string };
type Spelling = { path: string; line: number; name: string | undefined; values: string[] };

const quoted = (values: readonly string[]) => values.map((value) => `'${value}'`).join(', ');

function stringIn(node: ts.Node): string[] {
  const literal = ts.isLiteralTypeNode(node) ? node.literal : node;
  return ts.isStringLiteralLike(literal) ? [literal.text] : [];
}

function valuesOf(node: ts.Node): string[] {
  if (ts.isUnionTypeNode(node)) return node.types.flatMap(stringIn);
  if (ts.isArrayLiteralExpression(node)) return node.elements.flatMap(stringIn);
  return [];
}

function declaredName(node: ts.Node): string | undefined {
  if (
    (ts.isTypeAliasDeclaration(node) || ts.isVariableDeclaration(node)) &&
    ts.isIdentifier(node.name)
  )
    return node.name.text;
  return undefined;
}

function spellingsIn({ path, content }: SourceFile): Spelling[] {
  const source = ts.createSourceFile(path, content, ts.ScriptTarget.Latest, false);
  const spellings: Spelling[] = [];
  const visit = (node: ts.Node, enclosing: string | undefined) => {
    const name = declaredName(node) ?? enclosing;
    const values = valuesOf(node);
    if (values.length > 0) {
      const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
      spellings.push({ path, line, name, values });
    }
    ts.forEachChild(node, (child) => visit(child, name));
  };
  visit(source, undefined);
  return spellings;
}

function remedy(path: string, enumName: string): string {
  if (path.startsWith('supabase/functions/'))
    return 'Import the copy another Edge Function file keeps, or list this one in KEPT_COPIES in scripts/enumCopies.test.ts (ADR 0009).';
  return `Use Constants.public.Enums.${enumName} or Enums<'${enumName}'> from @watchline/domain. If it only matches by chance, list it in CHANCE_MATCHES in scripts/enumCopies.test.ts.`;
}

function driftOf({ path, name, enumName }: KeptCopy, spellings: Spelling[], enums: Enums) {
  const copy = spellings.find((spelling) => spelling.path === path && spelling.name === name);
  if (!copy)
    return [`${path}: found no copy of ${enumName} named ${name}. Correct its KEPT_COPIES entry.`];
  const values = enums[enumName] ?? [];
  const missing = values.filter((value) => !copy.values.includes(value));
  const extra = copy.values.filter((value) => !values.includes(value));
  const edits = [
    ...(missing.length > 0 ? [`add ${quoted(missing)}`] : []),
    ...(extra.length > 0 ? [`remove ${quoted(extra)}`] : []),
  ];
  return edits.length > 0
    ? [
        `${path}:${copy.line}: ${name} differs from ${enumName} in packages/domain/src/db.ts: ${edits.join(' and ')}.`,
      ]
    : [];
}

export function enumCopyProblems({
  files,
  enums,
  kept,
  chanceMatches,
}: {
  files: SourceFile[];
  enums: Enums;
  kept: KeptCopy[];
  chanceMatches: KeptCopy[];
}): string[] {
  const spellings = files.flatMap(spellingsIn);
  const isListed = (spelling: Spelling, enumName: string) =>
    [...kept, ...chanceMatches].some(
      (copy) =>
        copy.path === spelling.path && copy.name === spelling.name && copy.enumName === enumName,
    );
  const unlisted = spellings.flatMap((spelling) =>
    Object.entries(enums)
      .filter(
        ([enumName, values]) =>
          values.every((value) => spelling.values.includes(value)) && !isListed(spelling, enumName),
      )
      .map(
        ([enumName, values]) =>
          `${spelling.path}:${spelling.line}: spells out ${enumName} (${quoted(values)}). ${remedy(spelling.path, enumName)}`,
      ),
  );
  return [...unlisted, ...kept.flatMap((copy) => driftOf(copy, spellings, enums))];
}

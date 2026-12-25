import ts from 'typescript';

export type SourceFile = { path: string; content: string };
export type Holder = { path: string; line: number; name: string };
export type Copied = { shape: string; holders: Holder[] };
export type Allowed = { name: string; files: string[]; reason: string };
export type NewCopy = { copies: Holder[]; original: Holder };

const shortestWorthSharing = 20;

const notOurs = [/^\.claude\//, /^scripts\/fixtures\//, /^packages\/domain\/src\/db\.ts$/];

export const isChecked = (path: string) =>
  /\.[cm]?[jt]sx?$/.test(path) && !notOurs.some((pattern) => pattern.test(path));

type FunctionLike = ts.FunctionDeclaration | ts.FunctionExpression | ts.ArrowFunction;

type NamedFunction = { name: string; node: FunctionLike };

function topLevelFunctions(source: ts.SourceFile): NamedFunction[] {
  return source.statements.flatMap((statement): NamedFunction[] => {
    if (ts.isFunctionDeclaration(statement)) {
      return [{ name: statement.name?.text ?? 'default', node: statement }];
    }
    if (!ts.isVariableStatement(statement)) return [];
    return statement.declarationList.declarations.flatMap(({ name, initializer }) =>
      initializer && (ts.isArrowFunction(initializer) || ts.isFunctionExpression(initializer))
        ? [{ name: name.getText(source), node: initializer }]
        : [],
    );
  });
}

function localNames(root: ts.Node): Map<string, string> {
  const names = new Map<string, string>();
  const visit = (node: ts.Node) => {
    if ((ts.isParameter(node) || ts.isVariableDeclaration(node)) && ts.isIdentifier(node.name)) {
      if (!names.has(node.name.text)) names.set(node.name.text, `$${names.size}`);
    }
    ts.forEachChild(node, visit);
  };
  visit(root);
  return names;
}

function isKey(node: ts.Identifier): boolean {
  const { parent } = node;
  return (
    (ts.isPropertyAccessExpression(parent) && parent.name === node) ||
    (ts.isPropertyAssignment(parent) && parent.name === node) ||
    (ts.isMethodDeclaration(parent) && parent.name === node) ||
    (ts.isBindingElement(parent) && parent.propertyName === node)
  );
}

function tokensOf(node: ts.Node, source: ts.SourceFile, locals: Map<string, string>): string[] {
  if (ts.isTypeNode(node)) return [];
  if (ts.isIdentifier(node)) {
    const local = locals.get(node.text);
    if (!local || isKey(node)) return [node.text];
    return ts.isShorthandPropertyAssignment(node.parent) ? [node.text, ':', local] : [local];
  }
  const children = node.getChildren(source);
  if (children.length > 0) return children.flatMap((child) => tokensOf(child, source, locals));
  const text = node.getText(source);
  return text === '' || text === ',' || text === ';' ? [] : [text];
}

function shapesIn({ path, content }: SourceFile): (Holder & { shape: string })[] {
  const kind = path.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const source = ts.createSourceFile(path, content, ts.ScriptTarget.Latest, true, kind);
  return topLevelFunctions(source).flatMap(({ name, node }) => {
    if (!node.body) return [];
    const locals = localNames(node);
    const body = tokensOf(node.body, source, locals);
    if (body.length < shortestWorthSharing) return [];
    const parameters = node.parameters.flatMap((parameter) => tokensOf(parameter, source, locals));
    const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
    return [{ path, line, name, shape: [...parameters, '=>', ...body].join(' ') }];
  });
}

const distinct = <T>(items: T[]) => [...new Set(items)];

export function copiedFunctions(files: SourceFile[]): Copied[] {
  const holders = new Map<string, Holder[]>();
  for (const { shape, ...holder } of files.flatMap(shapesIn)) {
    holders.set(shape, [...(holders.get(shape) ?? []), holder]);
  }
  return [...holders]
    .map(([shape, holders]) => ({ shape, holders }))
    .filter(({ holders }) => distinct(holders.map(({ path }) => path)).length > 1);
}

const sharedPlace = /^packages\/|\/_shared\/|\/(?:fake[A-Z][^/]*|[^/]+(?:Fakes|Testing))\.tsx?$/;

const reach = ({ path }: Holder) =>
  (/\.test\.[jt]sx?$/.test(path) ? 2 : 0) + (sharedPlace.test(path) ? 0 : 1);

const entryFor = ({ holders }: Copied, allowed: Allowed[]) =>
  allowed.find(({ name, files }) =>
    holders.some((holder) => holder.name === name && files.includes(holder.path)),
  );

export function newCopies(
  copied: Copied[],
  allowed: Allowed[],
  onMaster: (path: string) => string | null,
): NewCopy[] {
  return copied.flatMap((group) => {
    const known = entryFor(group, allowed)?.files ?? [];
    const extra = group.holders.filter(({ path }) => !known.includes(path));
    if (extra.length === 0) return [];
    const wasThere = ({ path }: Holder) => {
      const content = onMaster(path);
      return content !== null && shapesIn({ path, content }).some((f) => f.shape === group.shape);
    };
    const inOrder = [...group.holders].sort((a, b) => reach(a) - reach(b));
    const original =
      inOrder.find(({ path }) => known.includes(path)) ?? inOrder.find(wasThere) ?? inOrder[0];
    return [{ original, copies: extra.filter(({ path }) => path !== original.path) }];
  });
}

export function withoutGoneCopies(copied: Copied[], allowed: Allowed[]): Allowed[] {
  return allowed.flatMap((entry) => {
    const group = copied.find((candidate) => entryFor(candidate, [entry]));
    const files = entry.files.filter((file) => group?.holders.some(({ path }) => path === file));
    return files.length > 1 ? [{ ...entry, files }] : [];
  });
}

import ts from 'typescript';
import { declaredNames, parse, shapeOf, type Token, tokensOf } from './codeTokens';

export type SourceFile = { path: string; content: string };
export type Holder = { path: string; line: number; name: string; start: number; end: number };
export type Kind = 'function' | 'steps' | 'pattern';
export type Copied = { kind: Kind; shape: string; size: number; holders: Holder[] };
export type CopyKind = {
  copiedIn: (files: SourceFile[]) => Copied[];
  isIn: (file: SourceFile, copied: Copied) => boolean;
};

const fewestFunctionTokens = 20;
const fewestSteps = 4;
const fewestStepTokens = 40;
const shortestPattern = 10;

const parsed = new WeakMap<SourceFile, ts.SourceFile>();

function sourceOf(file: SourceFile): ts.SourceFile {
  const source = parsed.get(file) ?? parse(file.path, file.content);
  parsed.set(file, source);
  return source;
}

const holderOf = (source: ts.SourceFile, name: string, first: ts.Node, last = first): Holder => {
  const start = first.getStart(source);
  const line = source.getLineAndCharacterOfPosition(start).line + 1;
  return { path: source.fileName, line, name, start, end: last.end };
};

function groupBy<T>(items: T[], keyOf: (item: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  return groups;
}

const inTwoFiles = (paths: string[]) => paths.some((path) => path !== paths[0]);

type Shaped = { shape: string; holder: Holder };

const singlePiece = (kind: Kind, piecesIn: (file: SourceFile) => Shaped[]): CopyKind => ({
  copiedIn: (files) =>
    [...groupBy(files.flatMap(piecesIn), ({ shape }) => shape)]
      .map(([shape, pieces]) => ({
        kind,
        shape,
        size: 1,
        holders: pieces.map(({ holder }) => holder),
      }))
      .filter(({ holders }) => inTwoFiles(holders.map(({ path }) => path))),
  isIn: (file, copied) => piecesIn(file).some(({ shape }) => shape === copied.shape),
});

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

const isDeclared = ({ scope }: Token) => scope !== undefined;

function functionsIn(file: SourceFile): Shaped[] {
  const source = sourceOf(file);
  return topLevelFunctions(source).flatMap(({ name, node }) => {
    if (!node.body) return [];
    const names = declaredNames(node);
    const body = tokensOf(node.body, source, names);
    if (body.length < fewestFunctionTokens) return [];
    const parameters = node.parameters.flatMap((parameter) => tokensOf(parameter, source, names));
    const shape = shapeOf([...parameters, { text: '=>' }, ...body], isDeclared);
    return [{ shape, holder: holderOf(source, name, node) }];
  });
}

function patternsIn(file: SourceFile): Shaped[] {
  const source = sourceOf(file);
  const found: Shaped[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isRegularExpressionLiteral(node) && node.text.length >= shortestPattern) {
      found.push({ shape: node.text, holder: holderOf(source, node.text, node) });
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

type Step = { node: ts.Statement; tokens: Token[]; weight: number };
type StepList = { source: ts.SourceFile; steps: Step[]; isLocal: (token: Token) => boolean };
type Run = { list: StepList; from: number };

const carriesNoStep = (statement: ts.Statement) =>
  ts.isImportDeclaration(statement) ||
  ts.isExportDeclaration(statement) ||
  ts.isInterfaceDeclaration(statement) ||
  ts.isTypeAliasDeclaration(statement);

function onlyCallsHook(statement: ts.Statement): boolean {
  const isHookCall = (value?: ts.Expression): boolean => {
    if (value && ts.isPropertyAccessExpression(value)) return isHookCall(value.expression);
    return (
      value !== undefined &&
      ts.isCallExpression(value) &&
      ts.isIdentifier(value.expression) &&
      /^use[A-Z]/.test(value.expression.text) &&
      !value.arguments.some(ts.isFunctionLike)
    );
  };
  return (
    ts.isVariableStatement(statement) &&
    statement.declarationList.declarations.every(({ initializer }) => isHookCall(initializer))
  );
}

function stepListsIn(file: SourceFile): StepList[] {
  const source = sourceOf(file);
  const names = declaredNames(source);
  const lists: StepList[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isSourceFile(node) || ts.isBlock(node) || ts.isCaseOrDefaultClause(node)) {
      const statements = node.statements.filter((statement) => !carriesNoStep(statement));
      if (statements.length >= fewestSteps) {
        const isLocal = ts.isSourceFile(node)
          ? isDeclared
          : ({ scope }: Token) => scope === 'inner';
        const steps = statements.map((statement) => {
          const tokens = tokensOf(statement, source, names);
          return { node: statement, tokens, weight: onlyCallsHook(statement) ? 0 : tokens.length };
        });
        lists.push({ source, steps, isLocal });
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return lists;
}

const stepsOf = ({ list, from }: Run, size: number) => list.steps.slice(from, from + size);

const runShape = (run: Run, size: number) =>
  shapeOf(
    stepsOf(run, size).flatMap(({ tokens }) => [...tokens, { text: ';' }]),
    run.list.isLocal,
  );

const runsOf = (lists: StepList[], size: number): Run[] =>
  lists.flatMap((list) =>
    list.steps.flatMap((_, from) => (from + size <= list.steps.length ? [{ list, from }] : [])),
  );

function runHolder(run: Run, size: number): Holder {
  const { source } = run.list;
  const steps = stepsOf(run, size);
  const [firstLine] = steps[0].node.getText(source).split('\n');
  return holderOf(source, firstLine, steps[0].node, steps[size - 1].node);
}

const isHeavyEnough = (run: Run, size: number) =>
  stepsOf(run, size).reduce((sum, { weight }) => sum + weight, 0) >= fewestStepTokens;

export const isWithin = (inner: Holder, outer: Holder) =>
  inner.path === outer.path &&
  inner.start >= outer.start &&
  inner.end <= outer.end &&
  inner.end - inner.start < outer.end - outer.start;

const isCoveredBy = (group: Copied, larger: Copied) =>
  group.holders.every((holder) => larger.holders.some((outer) => isWithin(holder, outer)));

export const withoutCovered = (copied: Copied[]): Copied[] =>
  copied.filter(
    (group) => group.kind === 'function' || !copied.some((larger) => isCoveredBy(group, larger)),
  );

const withoutOverlaps = (holders: Holder[]) => {
  const kept: Holder[] = [];
  for (const holder of holders) {
    if (!kept.some(({ path, end }) => path === holder.path && holder.start < end))
      kept.push(holder);
  }
  return kept;
};

function copiedSteps(files: SourceFile[]): Copied[] {
  const copied: Copied[] = [];
  let runs = runsOf(files.flatMap(stepListsIn), fewestSteps);
  for (let size = fewestSteps; runs.length > 0; size += 1) {
    const longEnough = runs.filter(({ list, from }) => from + size <= list.steps.length);
    const shared = [...groupBy(longEnough, (run) => runShape(run, size))].filter(([, group]) =>
      inTwoFiles(group.map(({ list }) => list.source.fileName)),
    );
    for (const [shape, group] of shared) {
      if (!isHeavyEnough(group[0], size)) continue;
      const holders = withoutOverlaps(group.map((run) => runHolder(run, size)));
      copied.push({ kind: 'steps', shape, size, holders });
    }
    runs = shared.flatMap(([, group]) => group);
  }
  return withoutCovered(copied);
}

export const copyKinds: Record<Kind, CopyKind> = {
  function: singlePiece('function', functionsIn),
  steps: {
    copiedIn: copiedSteps,
    isIn: (file, { shape, size }) =>
      runsOf(stepListsIn(file), size).some((run) => runShape(run, size) === shape),
  },
  pattern: singlePiece('pattern', patternsIn),
};

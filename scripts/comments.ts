import ts from 'typescript';

export type Comment = { line: number; text: string };
export type Baseline = Record<string, number>;
export type Excess = { path: string; count: number; allowed: number };

const scriptExtensions = ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs'];
const sqlExtensions = ['.sql'];
const hashExtensions = ['.sh', '.yml', '.yaml', '.toml'];

const generatedPaths = ['packages/domain/src/db.ts', 'supabase/config.toml'];
const shippedMigrations = 'supabase/migrations/';
const skillsCopiedFromUpstream = '.claude/';
const workflows = '.github/workflows/';

const directive =
  /^(\/\/\/?|\/\*+|#|--)\s*(biome-ignore|@jest-environment |@ts-expect-error|@ts-check|@ts-nocheck|<reference |Stryker (disable|restore)|yaml-language-server:|shellcheck )/;

const hasExtension = (path: string, extensions: string[]) =>
  extensions.some((extension) => path.endsWith(extension));

export function isChecked(path: string): boolean {
  return (
    hasExtension(path, [...scriptExtensions, ...sqlExtensions, ...hashExtensions]) &&
    !generatedPaths.includes(path) &&
    !path.startsWith(shippedMigrations) &&
    !path.startsWith(skillsCopiedFromUpstream) &&
    !path.startsWith(workflows)
  );
}

export function findComments(path: string, content: string): Comment[] {
  const ranges = hasExtension(path, scriptExtensions)
    ? scriptCommentRanges(path, content)
    : hasExtension(path, sqlExtensions)
      ? sqlCommentRanges(content)
      : hashCommentRanges(content);
  return ranges
    .map(({ start, end }) => ({ line: lineAt(content, start), text: content.slice(start, end) }))
    .filter((comment) => !directive.test(comment.text));
}

type Range = { start: number; end: number };

const lineAt = (content: string, offset: number) => content.slice(0, offset).split('\n').length;

function scriptCommentRanges(path: string, content: string): Range[] {
  const kind = /\.[jt]sx$/.test(path)
    ? ts.ScriptKind.TSX
    : /\.[cm]?js$/.test(path)
      ? ts.ScriptKind.JS
      : ts.ScriptKind.TS;
  const source = ts.createSourceFile(path, content, ts.ScriptTarget.Latest, true, kind);
  const found = new Map<number, Range>();
  const jsxText: Range[] = [];
  const collect = (ranges: ts.CommentRange[] | undefined) => {
    for (const range of ranges ?? []) found.set(range.pos, { start: range.pos, end: range.end });
  };
  const visit = (node: ts.Node) => {
    if (node.kind === ts.SyntaxKind.JsxText) {
      jsxText.push({ start: node.pos, end: node.end });
      return;
    }
    collect(ts.getLeadingCommentRanges(content, node.getFullStart()));
    collect(ts.getTrailingCommentRanges(content, node.end));
    for (const child of node.getChildren(source)) visit(child);
  };
  visit(source);
  const isText = (range: Range) =>
    jsxText.some((text) => range.start >= text.start && range.start < text.end);
  return [...found.values()].filter((range) => !isText(range)).sort((a, b) => a.start - b.start);
}

function sqlCommentRanges(content: string): Range[] {
  const ranges: Range[] = [];
  let i = 0;
  while (i < content.length) {
    const rest = content.slice(i);
    if (rest.startsWith('--')) {
      const end = content.indexOf('\n', i);
      const stop = end === -1 ? content.length : end;
      ranges.push({ start: i, end: stop });
      i = stop;
    } else if (rest.startsWith('/*')) {
      const end = content.indexOf('*/', i + 2);
      const stop = end === -1 ? content.length : end + 2;
      ranges.push({ start: i, end: stop });
      i = stop;
    } else if (content[i] === "'" || content[i] === '"') {
      i = closingQuote(content, i) + 1;
    } else {
      i += 1;
    }
  }
  return ranges;
}

function closingQuote(content: string, open: number): number {
  const quote = content[open];
  let i = open + 1;
  while (i < content.length) {
    if (content[i] === quote && content[i + 1] === quote) i += 2;
    else if (content[i] === quote) return i;
    else i += 1;
  }
  return content.length;
}

function hashCommentRanges(content: string): Range[] {
  const ranges: Range[] = [];
  let offset = 0;
  content.split('\n').forEach((line, index) => {
    const indent = line.length - line.trimStart().length;
    const isShebang = index === 0 && line.startsWith('#!');
    if (line.trimStart().startsWith('#') && !isShebang) {
      ranges.push({ start: offset + indent, end: offset + line.length });
    }
    offset += line.length + 1;
  });
  return ranges;
}

export function overBaseline(counts: Baseline, baseline: Baseline): Excess[] {
  return Object.entries(counts)
    .map(([path, count]) => ({ path, count, allowed: baseline[path] ?? 0 }))
    .filter((file) => file.count > file.allowed);
}

export function loosened(counts: Baseline, baseline: Baseline): Excess[] {
  return Object.entries(baseline)
    .map(([path, allowed]) => ({ path, count: counts[path] ?? 0, allowed }))
    .filter((file) => file.count < file.allowed);
}

export function lowered(counts: Baseline, baseline: Baseline): Baseline {
  return Object.fromEntries(
    Object.entries(baseline)
      .map(([path, allowed]) => [path, Math.min(allowed, counts[path] ?? 0)] as const)
      .filter(([, count]) => count > 0),
  );
}

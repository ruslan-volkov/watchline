import { posix } from 'node:path';
import ts from 'typescript';

export type SourceFile = { path: string; content: string };
export type UnusedExport = { path: string; packageName: string; name: string };
export type WaitingExport = {
  packageName: string;
  name: string;
  issues: readonly [number, ...number[]];
};
export type BypassedEntry = { path: string; name: string; packageName: string };

type NamedImport = { specifier: string; name: string };
type PublicValue = { name: string; module: string; sourceName: string };
type Package = { name: string; directory: string; entry: string; values: PublicValue[] };

const entryPattern = /^packages\/([^/]+)\/src\/index\.ts$/;
const testPattern = /\.(test|e2e)\.tsx?$/;
const fakePattern = /(^|\/)(fake[A-Z][^/]*|[^/]+Fakes)\.tsx?$/;
const wholeModule = '*';

export const isChecked = (path: string): boolean => /\.[cm]?[jt]sx?$/.test(path);

const isShipped = (path: string) => !testPattern.test(path) && !fakePattern.test(path);

const parse = (file: SourceFile) =>
  ts.createSourceFile(file.path, file.content, ts.ScriptTarget.Latest, false);

const withoutExtension = (path: string) => path.replace(/\.tsx?$/, '');

const resolveFrom = (path: string, specifier: string) =>
  withoutExtension(posix.join(posix.dirname(path), specifier));

function importsOf(source: ts.SourceFile): NamedImport[] {
  return source.statements.flatMap((statement) => {
    if (!ts.isImportDeclaration(statement) && !ts.isExportDeclaration(statement)) return [];
    if (!statement.moduleSpecifier || !ts.isStringLiteral(statement.moduleSpecifier)) return [];
    const specifier = statement.moduleSpecifier.text;
    const bindings = ts.isImportDeclaration(statement)
      ? statement.importClause?.namedBindings
      : statement.exportClause;
    if (bindings && (ts.isNamedImports(bindings) || ts.isNamedExports(bindings)))
      return bindings.elements.map((element) => ({
        specifier,
        name: (element.propertyName ?? element.name).text,
      }));
    const takesWholeModule = bindings !== undefined || ts.isExportDeclaration(statement);
    return takesWholeModule ? [{ specifier, name: wholeModule }] : [];
  });
}

function declaredValues(statement: ts.Statement): string[] {
  const isExported =
    ts.canHaveModifiers(statement) &&
    ts.getModifiers(statement)?.some(({ kind }) => kind === ts.SyntaxKind.ExportKeyword);
  if (!isExported) return [];
  if (ts.isVariableStatement(statement))
    return statement.declarationList.declarations.flatMap(({ name }) =>
      ts.isIdentifier(name) ? [name.text] : [],
    );
  const isNamedValue =
    ts.isFunctionDeclaration(statement) ||
    ts.isClassDeclaration(statement) ||
    ts.isEnumDeclaration(statement);
  return isNamedValue && statement.name ? [statement.name.text] : [];
}

function publicValues(source: ts.SourceFile): PublicValue[] {
  const entry = withoutExtension(source.fileName);
  return source.statements.flatMap((statement) => {
    if (!ts.isExportDeclaration(statement))
      return declaredValues(statement).map((name) => ({ name, module: entry, sourceName: name }));
    const { exportClause, moduleSpecifier } = statement;
    if (statement.isTypeOnly || !exportClause || !ts.isNamedExports(exportClause)) return [];
    const module =
      moduleSpecifier && ts.isStringLiteral(moduleSpecifier)
        ? resolveFrom(source.fileName, moduleSpecifier.text)
        : entry;
    return exportClause.elements
      .filter((element) => !element.isTypeOnly)
      .map((element) => ({
        name: element.name.text,
        module,
        sourceName: (element.propertyName ?? element.name).text,
      }));
  });
}

function bypassesIn(path: string, imports: NamedImport[], owner: Package): BypassedEntry[] {
  return imports
    .filter(({ specifier }) => specifier.startsWith('.'))
    .flatMap(({ specifier, name }) => {
      const target = resolveFrom(path, specifier);
      const reached = owner.values.find(
        (value) =>
          (target === value.module && name === value.sourceName) ||
          (target === withoutExtension(owner.entry) && name === value.name),
      );
      return reached ? [{ path, name: reached.name, packageName: owner.name }] : [];
    });
}

export function checkExports(
  files: SourceFile[],
  waiting: readonly WaitingExport[] = [],
): {
  unused: UnusedExport[];
  staleWaiting: WaitingExport[];
  bypassed: BypassedEntry[];
} {
  const sources = files.map(parse);
  const packages = sources.flatMap((source): Package[] => {
    const directory = entryPattern.exec(source.fileName)?.[1];
    if (!directory) return [];
    return [
      {
        name: `@watchline/${directory}`,
        directory: `packages/${directory}/`,
        entry: source.fileName,
        values: publicValues(source),
      },
    ];
  });
  const imports = sources.map((source) => ({ path: source.fileName, names: importsOf(source) }));
  const used = new Set(
    imports
      .filter(({ path }) => isShipped(path))
      .flatMap(({ names }) => names.map(({ specifier, name }) => `${specifier}#${name}`)),
  );
  const unused = packages.flatMap(({ name: packageName, entry, values }) =>
    used.has(`${packageName}#${wholeModule}`)
      ? []
      : values
          .filter(({ name }) => !used.has(`${packageName}#${name}`))
          .map(({ name }) => ({ path: entry, packageName, name })),
  );
  const isSame = (a: { packageName: string; name: string }, b: typeof a) =>
    a.packageName === b.packageName && a.name === b.name;

  return {
    unused: unused.filter((value) => !waiting.some((exception) => isSame(exception, value))),
    staleWaiting: waiting.filter((exception) => !unused.some((value) => isSame(value, exception))),
    bypassed: imports
      .filter(({ path }) => testPattern.test(path))
      .flatMap(({ path, names }) => {
        const owner = packages.find(({ directory }) => path.startsWith(directory));
        return owner ? bypassesIn(path, names, owner) : [];
      }),
  };
}

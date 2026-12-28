import ts from 'typescript';

type Scope = 'module' | 'inner';
export type Token = { text: string; scope?: Scope };
type Names = Map<string, Scope>;

export function parse(path: string, content: string): ts.SourceFile {
  const kind = path.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  return ts.createSourceFile(path, content, ts.ScriptTarget.Latest, true, kind);
}

const isDeclaration = (node: ts.Node) =>
  ts.isParameter(node) || ts.isVariableDeclaration(node) || ts.isBindingElement(node);

export function declaredNames(root: ts.Node): Names {
  const names: Names = new Map();
  const visit = (node: ts.Node, scope: Scope) => {
    if (isDeclaration(node) && ts.isIdentifier(node.name) && names.get(node.name.text) !== 'inner')
      names.set(node.name.text, scope);
    const inside = ts.isFunctionLike(node) || ts.isBlock(node) ? 'inner' : scope;
    ts.forEachChild(node, (child) => visit(child, inside));
  };
  visit(root, ts.isSourceFile(root) ? 'module' : 'inner');
  return names;
}

function isKey(node: ts.Identifier): boolean {
  const { parent } = node;
  return (
    (ts.isPropertyAccessExpression(parent) && parent.name === node) ||
    (ts.isPropertyAssignment(parent) && parent.name === node) ||
    (ts.isMethodDeclaration(parent) && parent.name === node) ||
    (ts.isJsxAttribute(parent) && parent.name === node) ||
    (ts.isBindingElement(parent) && parent.propertyName === node)
  );
}

const isShorthand = ({ parent }: ts.Identifier) =>
  ts.isShorthandPropertyAssignment(parent) ||
  (ts.isBindingElement(parent) &&
    ts.isObjectBindingPattern(parent.parent) &&
    !parent.propertyName &&
    !parent.dotDotDotToken);

export function tokensOf(node: ts.Node, source: ts.SourceFile, names: Names): Token[] {
  if (ts.isTypeNode(node)) return [];
  if (ts.isIdentifier(node)) {
    const scope = names.get(node.text);
    if (!scope || isKey(node)) return [{ text: node.text }];
    const name = { text: node.text, scope };
    return isShorthand(node) ? [{ text: node.text }, { text: ':' }, name] : [name];
  }
  const children = node.getChildren(source);
  if (children.length > 0) return children.flatMap((child) => tokensOf(child, source, names));
  const text = node.getText(source);
  return text === '' || text === ',' || text === ';' ? [] : [{ text }];
}

export function shapeOf(tokens: Token[], isLocal: (token: Token) => boolean): string {
  const numbers = new Map<string, number>();
  return tokens
    .map((token) => {
      if (!isLocal(token)) return token.text;
      if (!numbers.has(token.text)) numbers.set(token.text, numbers.size);
      return `$${numbers.get(token.text)}`;
    })
    .join(' ');
}

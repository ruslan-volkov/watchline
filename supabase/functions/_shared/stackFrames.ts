export interface StackFrame {
  filename: string;
  function: string;
  lineno: number;
  colno: number;
  in_app: boolean;
  platform: 'node:javascript';
}

const V8_FRAME = /^\s*at (?:(.+?) \()?(.+?):(\d+):(\d+)\)?\s*$/;
const BELOW_FUNCTIONS = /^.*(?:^|\/)functions\/(.+)$/;
const UNKNOWN_FUNCTION = '?';

function filenameOf(path: string): string {
  const withoutScheme = path.replace(/^file:\/\//, '');
  return withoutScheme.match(BELOW_FUNCTIONS)?.[1] ?? withoutScheme;
}

const isInApp = (filename: string) =>
  !filename.startsWith('ext:') && !filename.includes('node_modules');

function frameFrom(line: string): StackFrame | null {
  const match = line.match(V8_FRAME);
  if (!match) return null;
  const [, name, path, lineno, colno] = match;
  const filename = filenameOf(path);
  return {
    filename,
    function: name?.replace(/^async /, '') || UNKNOWN_FUNCTION,
    lineno: Number(lineno),
    colno: Number(colno),
    in_app: isInApp(filename),
    platform: 'node:javascript',
  };
}

export function framesOldestFirst(stack: string | undefined): StackFrame[] {
  if (!stack) return [];
  return stack
    .split('\n')
    .map(frameFrom)
    .filter((frame): frame is StackFrame => frame !== null)
    .reverse();
}

export interface DescribedError {
  type: string;
  message: string;
  code: string | null;
  stack?: string;
}

function codeOf(error: object): string | null {
  const code = 'code' in error ? error.code : null;
  return typeof code === 'string' && /^\w+$/.test(code) ? code : null;
}

export function describeError(error: unknown): DescribedError {
  if (error instanceof Error) {
    const { name: type, message, stack } = error;
    return { type, message, code: codeOf(error), stack };
  }
  if (typeof error === 'object' && error !== null && 'message' in error) {
    return { type: 'Error', message: String(error.message), code: codeOf(error) };
  }
  return { type: 'Error', message: String(error), code: null };
}

const EMAIL = /[^\s@"'<>()]+@[^\s@"'<>()]+\.[^\s@"'<>()]+/g;
const DOUBLE_QUOTED = /"[^"]*"/g;
const SINGLE_QUOTED = /'[^']*'/g;

export function maskPersonalData(message: string): string {
  return message
    .replace(EMAIL, '[email]')
    .replace(DOUBLE_QUOTED, '"[value]"')
    .replace(SINGLE_QUOTED, "'[value]'");
}

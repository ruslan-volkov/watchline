export interface StackFrame {
  platform?: string;
  filename?: string;
  abs_path?: string;
  function?: string;
  module?: string;
  lineno?: number;
  colno?: number;
  in_app?: boolean;
  chunk_id?: string;
  lang?: string;
  resolved?: boolean;
}

export interface ReportedException {
  type: string;
  value: string;
  module?: string;
  mechanism: { handled: boolean; synthetic: boolean; type?: string };
  stacktrace?: { type: string; frames: StackFrame[] };
}

type Bag = Record<string, unknown>;

const isBag = (value: unknown): value is Bag => typeof value === 'object' && value !== null;

const STRING_FRAME_KEYS = ['platform', 'function', 'module', 'chunk_id', 'lang'] as const;
const NUMBER_FRAME_KEYS = ['lineno', 'colno'] as const;
const BOOLEAN_FRAME_KEYS = ['in_app', 'resolved'] as const;
const ADDRESS_FRAME_KEYS = ['filename', 'abs_path'] as const;

const withoutQuery = (address: string) => address.replace(/[?#].*$/s, '');

function picked(source: Bag, keys: readonly string[], type: 'string' | 'number' | 'boolean') {
  return Object.fromEntries(
    keys.filter((key) => typeof source[key] === type).map((key) => [key, source[key]]),
  );
}

function cleanFrame(frame: unknown): StackFrame | null {
  if (!isBag(frame)) return null;
  const addresses = Object.fromEntries(
    ADDRESS_FRAME_KEYS.filter((key) => typeof frame[key] === 'string').map((key) => [
      key,
      withoutQuery(frame[key] as string),
    ]),
  );
  return {
    ...picked(frame, STRING_FRAME_KEYS, 'string'),
    ...addresses,
    ...picked(frame, NUMBER_FRAME_KEYS, 'number'),
    ...picked(frame, BOOLEAN_FRAME_KEYS, 'boolean'),
  };
}

function cleanStacktrace(stacktrace: unknown): ReportedException['stacktrace'] | null {
  if (!isBag(stacktrace) || !Array.isArray(stacktrace.frames)) return null;
  return {
    type: typeof stacktrace.type === 'string' ? stacktrace.type : 'raw',
    frames: stacktrace.frames.map(cleanFrame).filter((frame) => frame !== null),
  };
}

function cleanMechanism(mechanism: unknown): ReportedException['mechanism'] {
  const source = isBag(mechanism) ? mechanism : {};
  return {
    handled: source.handled === true,
    synthetic: source.synthetic === true,
    ...(typeof source.type === 'string' ? { type: source.type } : {}),
  };
}

function cleanOneException(
  exception: unknown,
  mask: (text: string) => string,
): ReportedException | null {
  if (!isBag(exception)) return null;
  const stacktrace = cleanStacktrace(exception.stacktrace);
  return {
    type: typeof exception.type === 'string' ? exception.type : 'Error',
    value: typeof exception.value === 'string' ? mask(exception.value) : '',
    ...(typeof exception.module === 'string' ? { module: exception.module } : {}),
    mechanism: cleanMechanism(exception.mechanism),
    ...(stacktrace ? { stacktrace } : {}),
  };
}

export function cleanExceptionList(
  list: unknown,
  mask: (text: string) => string,
): ReportedException[] {
  if (!Array.isArray(list)) return [];
  return list
    .map((exception) => cleanOneException(exception, mask))
    .filter((exception) => exception !== null);
}

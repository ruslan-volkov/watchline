import { describeError, maskPersonalData } from './describeError.ts';
import { framesOldestFirst } from './stackFrames.ts';

type MediaType = 'movie' | 'tv';

export interface LogFacts {
  cadence?: 'nightly' | 'weekly';
  mediaId?: string;
  mediaType?: MediaType;
  tmdbId?: number;
  due?: number;
  refreshed?: number;
  failed?: number;
  batches?: number;
  messages?: number;
  devices?: number;
}

type Written<Message extends string> =
  Record<never, never> extends Record<Message, unknown> ? never : Message;

type Write = <const Message extends string>(
  message: Written<Message>,
  details?: { error?: unknown; withholdMessage?: true; facts?: LogFacts },
) => void;

export interface Log {
  info: Write;
  warn: Write;
  error: Write;
}

const ADDRESS = /\b[a-z][a-z\d+.-]*:\/\/[^\s)]+/gi;
const QUERY_STRING = /\?[^\s)]+/g;
const UUID = /\b[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}\b/gi;
const IPV4 = /\b\d{1,3}(?:\.\d{1,3}){3}\b/g;
const IPV6 =
  /\b(?:[\da-f]{1,4}:){2,7}(?::?[\da-f]{1,4})?|(?:\b[\da-f]{1,4})?::(?:[\da-f]{1,4}:?)+/gi;

const maskAddresses = (message: string) =>
  message
    .replace(ADDRESS, '[address]')
    .replace(QUERY_STRING, '?[query]')
    .replace(UUID, '[id]')
    .replace(IPV4, '[ip]')
    .replace(IPV6, '[ip]');

function summaryOf(error: unknown, withholdMessage: boolean): string {
  const { type, message, code, stack } = describeError(error);
  if (code) return code;
  const thrownAt = framesOldestFirst(stack).findLast((frame) => frame.in_app);
  const place = thrownAt ? ` at ${thrownAt.filename}:${thrownAt.lineno}` : '';
  if (withholdMessage) return `${type}${place}`;
  return `${type}: ${maskAddresses(maskPersonalData(message))}${place}`;
}

const listed = (facts: LogFacts) =>
  Object.entries(facts)
    .map(([name, value]) => ` ${name}=${value}`)
    .join('');

export function createLog(source: string, out: Pick<Console, 'info' | 'warn' | 'error'> = console) {
  const writeTo =
    (level: keyof Log): Write =>
    (message, { error, withholdMessage = false, facts = {} } = {}) => {
      const summary = error === undefined ? '' : ` (${summaryOf(error, withholdMessage)})`;
      out[level](`${source}: ${message}${listed(facts)}${summary}`);
    };
  return { info: writeTo('info'), warn: writeTo('warn'), error: writeTo('error') } satisfies Log;
}

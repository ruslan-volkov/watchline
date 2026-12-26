import type * as v from 'valibot';

import { decode } from '../decode';
import { CatalogueReplyError } from './catalogueReplyError';

export const CATALOGUE_TIMEOUT_MS = 10_000;

const unexpectedReply = (problem: string) => new CatalogueReplyError('unexpected-reply', problem);

export async function readCatalogueReply(
  res: Response,
  path: string,
  signal: AbortSignal,
): Promise<unknown> {
  try {
    return await res.json();
  } catch {
    signal.throwIfAborted();
    throw unexpectedReply(`${path}: not JSON`);
  }
}

export function decodeCatalogueReply<S extends v.GenericSchema>(
  schema: S,
  reply: unknown,
): v.InferOutput<S> {
  return decode(schema, reply, unexpectedReply);
}

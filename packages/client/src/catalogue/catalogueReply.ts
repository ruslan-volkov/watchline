import type * as v from 'valibot';

import { decode } from '../decode';
import { CatalogueReplyError } from './catalogueReplyError';

const unexpectedReply = (problem: string) => new CatalogueReplyError('unexpected-reply', problem);

export async function readCatalogueReply(res: Response, path: string): Promise<unknown> {
  try {
    return await res.json();
  } catch {
    throw unexpectedReply(`${path}: not JSON`);
  }
}

export function decodeCatalogueReply<S extends v.GenericSchema>(
  schema: S,
  reply: unknown,
): v.InferOutput<S> {
  return decode(schema, reply, unexpectedReply);
}

import type * as v from 'valibot';

import { decode } from '../decode';
import { ArrError } from './arrError';
import type { ArrConfig } from './arrConfig';

const RADARR_5_AND_SONARR_4_API = '/api/v3';
const READ_TIMEOUT_MS = 8_000;
const WRITE_WAITS_FOR_METADATA_SERVERS_MS = 30_000;

export type Target = Pick<ArrConfig, 'url' | 'apiKey'>;

interface Write {
  method: 'POST' | 'PUT';
  body: unknown;
}

const unexpectedReply = (problem: string) => new ArrError('unexpected-reply', problem);

async function arrText({ url, apiKey }: Target, path: string, write?: Write): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(),
    write ? WRITE_WAITS_FOR_METADATA_SERVERS_MS : READ_TIMEOUT_MS,
  );
  try {
    let res: Response;
    try {
      res = await fetch(`${url}${RADARR_5_AND_SONARR_4_API}${path}`, {
        method: write?.method,
        headers: {
          'X-Api-Key': apiKey,
          accept: 'application/json',
          ...(write ? { 'Content-Type': 'application/json' } : null),
        },
        body: write ? JSON.stringify(write.body) : undefined,
        signal: controller.signal,
      });
    } catch {
      throw new ArrError('unreachable');
    }
    if (res.status === 401) throw new ArrError('unauthorized');
    if (!res.ok) throw new ArrError('http', res.status);
    try {
      return await res.text();
    } catch {
      throw new ArrError('unreachable');
    }
  } finally {
    clearTimeout(timer);
  }
}

function parseJson(text: string, path: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw unexpectedReply(`${path}: not JSON`);
  }
}

export async function arrFetch<S extends v.GenericSchema>(
  target: Target,
  path: string,
  schema: S,
  write?: Write,
): Promise<v.InferOutput<S>> {
  const text = await arrText(target, path, write);
  if (!text) throw unexpectedReply(`${path}: empty`);
  return decode(schema, parseJson(text, path), unexpectedReply);
}

export async function arrSend(target: Target, path: string, write: Write): Promise<void> {
  const text = await arrText(target, path, write);
  if (text) parseJson(text, path);
}

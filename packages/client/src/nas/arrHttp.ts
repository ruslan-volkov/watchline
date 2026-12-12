import * as Effect from 'effect/Effect';
import * as Schema from 'effect/Schema';
import type { ArrConfig } from './arrConfig';

/**
 * - `unreachable`: no answer (wrong address, NAS off, other network, timeout).
 * - `unauthorized`: the NAS answered but refused the API key.
 * - `wrong-app`: the address belongs to another service; `detail` is its name.
 * - `http`: anything else, including a reply that isn't Radarr/Sonarr JSON at
 *   all (a reverse proxy's login page, say); `detail` is the status code.
 * - `not-configured`: no quality profile or root folder picked yet.
 * - `not-ready`: Sonarr hasn't loaded the series' episodes (yet).
 */
export type ArrErrorKind =
  | 'unreachable'
  | 'unauthorized'
  | 'wrong-app'
  | 'http'
  | 'not-configured'
  | 'not-ready';

export class ArrError extends Error {
  constructor(
    readonly kind: ArrErrorKind,
    readonly detail?: string | number,
  ) {
    super(`Arr ${kind}${detail !== undefined ? ` ${detail}` : ''}`);
  }
}

/** A box that doesn't answer should fail in seconds, not at the OS TCP timeout. */
const READ_TIMEOUT_MS = 8_000;
/** Adding a title makes Radarr/Sonarr query their metadata servers first. */
const WRITE_TIMEOUT_MS = 30_000;

export type Target = Pick<ArrConfig, 'url' | 'apiKey'>;

export interface Write {
  method: 'POST' | 'PUT';
  body: unknown;
}

const fail = (kind: ArrErrorKind, detail?: string | number) =>
  Effect.fail(new ArrError(kind, detail));

const unreachable = () => new ArrError('unreachable');

// Radarr v5 and Sonarr v4 both serve their API under /api/v3.
const send = Effect.fnUntraced(
  function* ({ url, apiKey }: Target, path: string, write?: Write) {
    const signal = yield* Effect.abortSignal;
    const res = yield* Effect.tryPromise({
      try: () =>
        fetch(`${url}/api/v3${path}`, {
          method: write?.method,
          headers: {
            'X-Api-Key': apiKey,
            accept: 'application/json',
            ...(write ? { 'Content-Type': 'application/json' } : null),
          },
          body: write ? JSON.stringify(write.body) : undefined,
          signal,
        }),
      catch: unreachable,
    });
    if (res.status === 401) return yield* fail('unauthorized');
    if (!res.ok) return yield* fail('http', res.status);
    const text = yield* Effect.tryPromise({ try: () => res.text(), catch: unreachable });
    return { status: res.status, text };
  },
  Effect.scoped,
  (call, _target, _path, write) =>
    Effect.timeoutOrElse(call, {
      duration: write ? WRITE_TIMEOUT_MS : READ_TIMEOUT_MS,
      orElse: () => fail('unreachable'),
    }),
);

export const arrRequest = <A>(
  target: Target,
  path: string,
  schema: Schema.ConstraintDecoder<A>,
  write?: Write,
): Effect.Effect<A, ArrError> =>
  send(target, path, write).pipe(
    Effect.flatMap(({ status, text }) =>
      Schema.decodeUnknownEffect(Schema.fromJsonString(schema))(text).pipe(
        Effect.mapError(() => new ArrError('http', status)),
      ),
    ),
  );

export const arrSend = (
  target: Target,
  path: string,
  write: Write,
): Effect.Effect<void, ArrError> => Effect.asVoid(send(target, path, write));

/** The profile and folder a new title goes to; `profileId` overrides the default. */
export const resolveTargets = (config: ArrConfig, profileId?: number) => {
  const qualityProfileId = profileId ?? config.qualityProfileId;
  const { rootFolderPath } = config;
  return qualityProfileId == null || rootFolderPath == null
    ? fail('not-configured')
    : Effect.succeed({ qualityProfileId, rootFolderPath });
};

export const Lookup = Schema.Array(Schema.Record(Schema.String, Schema.Unknown));

export const QueueItem = Schema.Struct({
  status: Schema.optionalKey(Schema.String),
  size: Schema.optionalKey(Schema.Number),
  sizeleft: Schema.optionalKey(Schema.Number),
});

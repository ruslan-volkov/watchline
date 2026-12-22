import type { QueueItem } from '@watchline/domain';
import * as v from 'valibot';

const missingWhenNull = <S extends v.GenericSchema>(schema: S) =>
  v.optional(
    v.pipe(
      v.nullable(schema),
      v.transform((value) => value ?? undefined),
    ),
  );

const queueEntries = {
  status: missingWhenNull(v.string()),
  size: missingWhenNull(v.number()),
  sizeleft: missingWhenNull(v.number()),
} satisfies Record<keyof QueueItem, v.GenericSchema>;

export const Queue = v.array(v.object(queueEntries));

export const EpisodeQueue = v.array(
  v.object({ ...queueEntries, episodeId: missingWhenNull(v.number()) }),
);

export const Lookup = v.array(v.looseObject({}));

import * as v from 'valibot';

export const UnreadReply = v.unknown();

export const LookupAsIs = v.array(v.looseObject({}));

export const QueueItems = v.array(
  v.object({
    status: v.optional(v.string()),
    size: v.optional(v.number()),
    sizeleft: v.optional(v.number()),
    episodeId: v.optional(v.number()),
  }),
);

import type { ErasureQueue } from './analyticsErasure.ts';

export function memoryErasureQueue(...userIds: string[]) {
  const queued = new Set(userIds);
  const rejected = new Set<string>();
  const queue: ErasureQueue & { queued: Set<string>; rejected: Set<string> } = {
    queued,
    rejected,
    async queue(userId) {
      queued.add(userId);
    },
    async pending(limit) {
      const fresh = [...queued].filter((id) => !rejected.has(id)).slice(0, limit);
      return { fresh, rejected: [...rejected].slice(0, limit - fresh.length) };
    },
    async complete(ids) {
      for (const id of ids) {
        queued.delete(id);
        rejected.delete(id);
      }
    },
    async reject(ids) {
      for (const id of ids) {
        rejected.delete(id);
        rejected.add(id);
      }
    },
  };
  return queue;
}

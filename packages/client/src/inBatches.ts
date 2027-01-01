export const ID_BATCH_SIZE = 50;

export function inBatches<T>(items: readonly T[], size = ID_BATCH_SIZE): T[][] {
  const batches: T[][] = [];
  for (let i = 0; i < items.length; i += size) batches.push(items.slice(i, i + size));
  return batches;
}

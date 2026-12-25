import { mapInPool } from './pool';

function gated() {
  const waiting: (() => void)[] = [];
  let inFlight = 0;
  let most = 0;
  const run = async (item: number) => {
    inFlight += 1;
    most = Math.max(most, inFlight);
    await new Promise<void>((resolve) => waiting.push(resolve));
    inFlight -= 1;
    return item * 10;
  };
  const releaseAll = async () => {
    while (waiting.length > 0 || inFlight > 0) {
      for (const resolve of waiting.splice(0)) resolve();
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  };
  return { run, releaseAll, most: () => most };
}

describe('mapInPool', () => {
  it('answers each item in order, with no more than the limit in flight', async () => {
    const { run, releaseAll, most } = gated();

    const done = mapInPool([1, 2, 3, 4, 5, 6, 7], 3, run);
    await releaseAll();

    await expect(done).resolves.toEqual([10, 20, 30, 40, 50, 60, 70]);
    expect(most()).toBe(3);
  });

  it('answers an empty list with an empty list', async () => {
    await expect(mapInPool([], 4, async (n: number) => n)).resolves.toEqual([]);
  });

  it('fails with the first failure and starts no more items after it', async () => {
    const started: number[] = [];
    const failure = new Error('item 2 failed');
    let finishItem1 = () => {};
    let failItem2 = () => {};

    const done = mapInPool([1, 2, 3, 4, 5], 2, async (item) => {
      started.push(item);
      if (item === 1) await new Promise<void>((resolve) => (finishItem1 = resolve));
      if (item === 2) await new Promise<void>((_, reject) => (failItem2 = () => reject(failure)));
      return item;
    });

    failItem2();
    await expect(done).rejects.toBe(failure);
    finishItem1();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(started).toEqual([1, 2]);
  });
});

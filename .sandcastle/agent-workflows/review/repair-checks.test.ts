import { type FailedCheck, repairChecks } from './repair-checks';

const MINUTE = 60_000;
const exportsFailed: FailedCheck = { name: 'Package exports', output: 'Public, but bypassed' };

const scenario = (results: FailedCheck[][], minutesLeft = 30) => {
  const repairs: FailedCheck[][] = [];
  return {
    repairs,
    options: {
      review: 'first review',
      runChecks: () => results.shift() ?? [],
      repair: async (_review: string, failed: FailedCheck[]) => {
        repairs.push(failed);
        return `review after repair ${repairs.length}`;
      },
      timeLeft: () => minutesLeft * MINUTE,
    },
  };
};

describe('repairChecks', () => {
  it('leaves the review alone when every check passes', async () => {
    const { options, repairs } = scenario([[]]);

    expect(await repairChecks(options)).toEqual({ review: 'first review', failed: [] });
    expect(repairs).toEqual([]);
  });

  it('gives the failures to the agent and keeps the review it returns', async () => {
    const { options, repairs } = scenario([[exportsFailed], []]);

    expect(await repairChecks(options)).toEqual({ review: 'review after repair 1', failed: [] });
    expect(repairs).toEqual([[exportsFailed]]);
  });

  it('stops after two repairs and reports what still fails', async () => {
    const { options, repairs } = scenario([[exportsFailed], [exportsFailed], [exportsFailed]]);

    expect(await repairChecks(options)).toEqual({
      review: 'review after repair 2',
      failed: [exportsFailed],
    });
    expect(repairs).toHaveLength(2);
  });

  it('checks again after a repair that broke off, and keeps the last whole review', async () => {
    const { options } = scenario([[exportsFailed], []]);
    const repair = async () => {
      throw new Error('aborted');
    };

    expect(await repairChecks({ ...options, repair })).toEqual({
      review: 'first review',
      failed: [],
    });
  });

  it('starts no repair it has no time to finish', async () => {
    const { options, repairs } = scenario([[exportsFailed]], 4);

    expect(await repairChecks(options)).toEqual({
      review: 'first review',
      failed: [exportsFailed],
    });
    expect(repairs).toEqual([]);
  });
});

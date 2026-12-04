import { mutationSummary } from './mutationScore';

const mutants = (...statuses: string[]) => statuses.map((status) => ({ status }));

describe('mutationSummary', () => {
  it('shows the overall score and each package score, as Stryker computes them', () => {
    const report = {
      files: {
        'packages/domain/src/watch/today.ts': { mutants: mutants('Killed', 'Killed', 'Survived') },
        'packages/domain/src/friends/friends.ts': { mutants: mutants('Timeout', 'NoCoverage') },
        'packages/client/src/nas/radarr.ts': {
          mutants: mutants('Killed', 'NoCoverage', 'NoCoverage'),
        },
      },
    };

    expect(mutationSummary(report)).toBe(
      [
        '## Mutation score: 50.00%',
        '',
        '| Package | Score | Killed | Timeout | Survived | No coverage |',
        '| --- | --- | --- | --- | --- | --- |',
        '| client | 33.33% | 1 | 0 | 0 | 2 |',
        '| domain | 60.00% | 2 | 1 | 1 | 1 |',
        '',
      ].join('\n'),
    );
  });

  it('leaves out the mutants Stryker could not test', () => {
    const report = {
      files: {
        'packages/domain/src/watch/today.ts': {
          mutants: mutants('Killed', 'Survived', 'RuntimeError', 'CompileError', 'Ignored'),
        },
      },
    };

    expect(mutationSummary(report)).toContain('## Mutation score: 50.00%');
  });
});

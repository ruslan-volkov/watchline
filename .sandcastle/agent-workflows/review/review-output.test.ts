import { commentableLines, renderVerdict, reviewRequest, splitComments } from './review-output';
import type { Review } from './review-schema';
import { AGENT_MARKER } from '../shared/agent-marker';

const diff = [
  'diff --git a/src/a.ts b/src/a.ts',
  'index 1111111..2222222 100644',
  '--- a/src/a.ts',
  '+++ b/src/a.ts',
  '@@ -10,4 +10,5 @@ export const a = () => {',
  ' const one = 1;',
  '-const two = 2;',
  '+const two = 3;',
  '+const three = 3;',
  ' const four = 4;',
  '@@ -40 +41 @@',
  '-old',
  '+new',
  '\\ No newline at end of file',
  'diff --git a/src/gone.ts b/src/gone.ts',
  'deleted file mode 100644',
  '--- a/src/gone.ts',
  '+++ /dev/null',
  '@@ -1,2 +0,0 @@',
  '-a',
  '-b',
  'diff --git a/src/new.ts b/src/new.ts',
  'new file mode 100644',
  '--- /dev/null',
  '+++ b/src/new.ts',
  '@@ -0,0 +1,2 @@',
  '+++ a line that looks like a header',
  '+second',
  '',
].join('\n');

const review = (overrides: Partial<Review> = {}): Review => ({
  standards: { verdict: 'pass', findings: '' },
  spec: { verdict: 'pass', findings: '' },
  fixed: [],
  comments: [],
  missingRules: [],
  ...overrides,
});

describe('commentableLines', () => {
  it('lists the added and context lines of each hunk, on the new side', () => {
    const lines = commentableLines(diff);

    expect([...(lines.get('src/a.ts') ?? [])]).toEqual([10, 11, 12, 13, 41]);
    expect([...(lines.get('src/new.ts') ?? [])]).toEqual([1, 2]);
    expect(lines.has('src/gone.ts')).toBe(false);
  });
});

describe('splitComments', () => {
  it('keeps comments on commentable lines inline and moves the rest out', () => {
    const onDiff = { path: 'src/a.ts', line: 12, body: 'Name it.' };
    const offDiff = { path: 'src/a.ts', line: 30, body: 'Unrelated.' };
    const otherFile = { path: 'src/b.ts', line: 1, body: 'Not in the diff.' };

    const { inline, outside } = splitComments([onDiff, offDiff, otherFile], commentableLines(diff));

    expect(inline).toEqual([onDiff]);
    expect(outside).toEqual([offDiff, otherFile]);
  });
});

describe('renderVerdict', () => {
  it('starts with the Standards heading the workflow looks for', () => {
    const verdict = renderVerdict(review(), []);

    expect(verdict.startsWith('## Standards: pass\n\nNo findings.\n')).toBe(true);
    expect(verdict).toContain('## Spec: pass');
    expect(verdict).not.toContain('## Fixed in this run');
    expect(verdict).not.toContain('## Comments outside the diff');
    expect(verdict).not.toContain('## Rules this review wanted and could not find');
  });

  it('lists the rules the review wanted and could not find', () => {
    const verdict = renderVerdict(
      review({ missingRules: ['A screen should not call Supabase directly.'] }),
      [],
    );

    expect(verdict).toContain(
      '## Rules this review wanted and could not find\n\n' +
        'No standard covers these yet. Each one is a candidate for CODING_STANDARDS.md.\n\n' +
        '- A screen should not call Supabase directly.\n',
    );
  });

  it('lists what was fixed and the comments that could not go inline', () => {
    const verdict = renderVerdict(
      review({
        spec: { verdict: 'no spec', findings: '' },
        fixed: ['Threw instead of returning an error'],
      }),
      [{ path: 'src/b.ts', line: 7, body: 'Line one.\nLine two.' }],
    );

    expect(verdict).toContain('## Spec: no spec');
    expect(verdict).toContain('## Fixed in this run\n\n- Threw instead of returning an error\n');
    expect(verdict).toContain('- `src/b.ts:7`: Line one. Line two.');
  });

  it('names the checks the run could not repair', () => {
    const verdict = renderVerdict(review(), [], [{ name: 'Package exports', output: 'long' }]);

    expect(verdict).toContain('## Checks this run could not repair');
    expect(verdict).toContain('- Package exports\n');
    expect(verdict).not.toContain('long');
  });
});

describe('reviewRequest', () => {
  it('builds a COMMENT review on the given commit, every comment on the new side', () => {
    const request = reviewRequest([{ path: 'src/a.ts', line: 12, body: 'Name it.' }], 'abc123');

    expect(request).toMatchObject({
      commit_id: 'abc123',
      event: 'COMMENT',
      comments: [
        { path: 'src/a.ts', line: 12, side: 'RIGHT', body: `Name it.\n\n${AGENT_MARKER}` },
      ],
    });
    expect(request.body).not.toBe('');
  });
});

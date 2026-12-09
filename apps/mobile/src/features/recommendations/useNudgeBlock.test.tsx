import { act } from 'react';
import { createRoot } from 'test-renderer';

import { ClientProvider, createClient, createMediaProvider } from '@watchline/client';
import type { NudgeBlock } from '../../../../../supabase/functions/recommend-media/rules';
import { useNudgeBlock } from './useNudgeBlock';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const client = createClient({
  url: 'http://localhost:54321',
  anonKey: 'anon',
  storage: { getItem: async () => null, setItem: async () => {}, removeItem: async () => {} },
});

type Rec = { nudge_count: number; last_nudged_at: string | null };

function Probe({ rec, onBlock }: { rec: Rec; onBlock: (block: NudgeBlock | null) => void }) {
  onBlock(useNudgeBlock(rec));
  return null;
}

/** What the Recommendations list decides for `rec`, with the clock showing `now`. */
function blockAt(rec: Rec, now: string): NudgeBlock | null | undefined {
  let seen: NudgeBlock | null | undefined;
  const root = createRoot();
  act(() => {
    root.render(
      <ClientProvider
        client={client}
        supabaseUrl="http://localhost:54321"
        catalogue={createMediaProvider({ tmdbAccessToken: undefined })}
        track={() => {}}
        session={null}
        now={() => new Date(now)}
      >
        <Probe
          rec={rec}
          onBlock={(block) => {
            seen = block;
          }}
        />
      </ClientProvider>,
    );
  });
  act(() => root.unmount());
  return seen;
}

describe('useNudgeBlock', () => {
  const nudgedOnce = { nudge_count: 1, last_nudged_at: '2026-03-01T20:00:00.000Z' };

  it('refuses a Nudge just before a day has passed since the last one', () => {
    expect(blockAt(nudgedOnce, '2026-03-02T19:59:59.999Z')).toBe('cooldown');
  });

  it('allows a Nudge once a day has passed since the last one', () => {
    expect(blockAt(nudgedOnce, '2026-03-02T20:00:00.000Z')).toBeNull();
  });

  it('refuses a fourth Nudge however long ago the third was', () => {
    expect(
      blockAt(
        { nudge_count: 3, last_nudged_at: '2026-01-01T00:00:00.000Z' },
        '2026-03-02T00:00:00Z',
      ),
    ).toBe('limit');
  });
});

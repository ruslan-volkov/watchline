import type { Track } from './events';

/** A Track that records what it was given. The type checks are the real assertions here:
 *  `npm run typecheck` fails if a call below stops compiling or an expected error goes away. */
function recorder() {
  const sent: unknown[][] = [];
  const track: Track = (...args) => {
    sent.push(args);
  };
  return { sent, track };
}

describe('Track', () => {
  it('takes an event without properties on its own', () => {
    const { sent, track } = recorder();
    track('signed_out');
    track('onboarding_completed');
    expect(sent).toEqual([['signed_out'], ['onboarding_completed']]);
  });

  it('takes an event with properties together with them', () => {
    const { sent, track } = recorder();
    track('signed_in', { method: 'email' });
    expect(sent).toEqual([['signed_in', { method: 'email' }]]);
  });

  it('refuses properties on an event that has none, and a missing one where they are due', () => {
    const { track } = recorder();
    // @ts-expect-error: `friend_request_sent` carries no properties.
    track('friend_request_sent', { anything: true });
    // @ts-expect-error: `signed_in` needs its `method`.
    track('signed_in');
    // @ts-expect-error: `signed_out` given an `undefined` second argument is still two arguments.
    track('signed_out', undefined);
  });
});

import { act } from 'react';
import { createRoot } from 'test-renderer';

import { type UsernameField, useUsernameField } from './useUsernameField';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const taken = {
  message: 'duplicate key value violates unique constraint "profiles_username_lower_key"',
  code: '23505',
};

function Probe({ initial, onField }: { initial?: string; onField: (f: UsernameField) => void }) {
  onField(useUsernameField(initial));
  return null;
}

/** Renders the hook starting from `initial`; `field()` reads its latest value. */
function render(initial?: string) {
  let latest: UsernameField | undefined;
  const root = createRoot();
  act(() =>
    root.render(
      <Probe
        initial={initial}
        onField={(f) => {
          latest = f;
        }}
      />,
    ),
  );
  return () => latest as UsernameField;
}

describe('useUsernameField', () => {
  it('starts from the Username it is given, with nothing refused', () => {
    const field = render('marin');

    expect(field()).toMatchObject({ username: 'marin', error: undefined });
  });

  it('saves what was typed without the spaces at either end, and keeps showing what was typed', () => {
    const field = render();

    act(() => field().onChangeText(' marin '));

    expect(field()).toMatchObject({ typed: ' marin ', username: 'marin' });
  });

  it('says a Username another User holds is taken', () => {
    const field = render();

    act(() => field().refuse(taken));

    expect(field().error).toBe('Ce pseudo est déjà pris');
  });

  it('lets any other failure through, showing nothing', () => {
    const field = render();
    const offline = new Error('Network request failed');

    act(() => expect(() => field().refuse(offline)).toThrow(offline));

    expect(field().error).toBeUndefined();
  });

  it('forgets the refusal once the Username is typed again', () => {
    const field = render('marin');
    act(() => field().refuse(taken));

    act(() => field().onChangeText('marine'));

    expect(field()).toMatchObject({ typed: 'marine', error: undefined });
  });
});

import { Constants } from '@watchline/domain';
import { statusColors } from '@watchline/tokens';

describe('statusColors from @watchline/tokens', () => {
  const statuses = [...Constants.public.Enums.watch_status].sort();

  it.each(['light', 'dark'] as const)(
    'has a badge colour for every watch status in %s',
    (scheme) => {
      expect(Object.keys(statusColors[scheme]).sort()).toEqual(statuses);
    },
  );
});

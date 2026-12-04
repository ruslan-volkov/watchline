import { ArrError } from '@watchline/client';

import { describeArrError } from './arrCopy';

describe('describeArrError', () => {
  it('names the service and says what to do', () => {
    expect(describeArrError(new ArrError('unauthorized'), 'sonarr')).toContain('Sonarr');
    expect(describeArrError(new ArrError('wrong-app', 'Sonarr'), 'radarr')).toBe(
      'Cette adresse répond comme Sonarr, pas comme Radarr.',
    );
  });

  it('does not leak a foreign error’s message', () => {
    expect(describeArrError(new Error('secret'), 'radarr')).not.toContain('secret');
  });
});

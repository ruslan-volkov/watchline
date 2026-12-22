import { EntryError } from '@watchline/domain';

import { raisesGlobalAlert } from '@watchline/client';
import { callerReportsFailures } from './mutationFailures';

describe('raisesGlobalAlert', () => {
  it('raises the global alert for a failed change nobody reports', () => {
    expect(raisesGlobalAlert(new Error('Network request failed'), undefined)).toBe(true);
    expect(raisesGlobalAlert(new Error('Network request failed'), {})).toBe(true);
  });

  it('leaves an EntryError to the screen that asked, flag or not', () => {
    expect(raisesGlobalAlert(new EntryError('not_all_aired', []), undefined)).toBe(false);
    expect(raisesGlobalAlert(new EntryError('not_all_aired', []), callerReportsFailures)).toBe(
      false,
    );
  });

  it('stays quiet for a Track or Status change whose caller reports its failures', () => {
    expect(raisesGlobalAlert(new Error('Network request failed'), callerReportsFailures)).toBe(
      false,
    );
  });

  it('raises the global alert when the flag is anything but true', () => {
    expect(raisesGlobalAlert(new Error('boom'), { callerReportsFailures: 'yes' })).toBe(true);
  });
});

import { shownStatus } from './entryStatus';

describe('shownStatus: the Status the page shows while a change is saved', () => {
  it('shows the Status the User just picked at once', () => {
    expect(shownStatus('plan_to_watch', 'watching')).toBe('watching');
    expect(shownStatus(null, 'completed')).toBe('completed');
  });

  it('shows the saved Status once nothing is being saved, so a refused change rolls back', () => {
    expect(shownStatus('plan_to_watch', null)).toBe('plan_to_watch');
  });

  it('shows no Status on a Media that isn’t tracked', () => {
    expect(shownStatus(null, null)).toBeNull();
  });
});

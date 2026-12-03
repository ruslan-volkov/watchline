import { errorMessage } from './errorMessage';

describe('errorMessage', () => {
  it('shows the message of an Error as it is', () => {
    expect(errorMessage(new Error('Invalid login credentials'))).toBe('Invalid login credentials');
  });

  it('shows anything else thrown as text', () => {
    expect(errorMessage('Network request failed')).toBe('Network request failed');
  });
});

import {
  feedbackMessageLength,
  isEmailShaped,
  MAX_FEEDBACK_MESSAGE_LENGTH,
  storedFeedbackMessage,
} from '@watchline/domain';

describe('storedFeedbackMessage', () => {
  it('trims spaces, tabs and line breaks at both ends, as the database does', () => {
    expect(storedFeedbackMessage(' \t\r\nThe row is empty\n ')).toBe('The row is empty');
  });

  it('keeps what is inside, and other spaces the database keeps', () => {
    expect(storedFeedbackMessage('a\n\nb')).toBe('a\n\nb');
    expect(storedFeedbackMessage('\u00a0a')).toBe('\u00a0a');
  });
});

describe('feedbackMessageLength', () => {
  it('counts characters as Postgres does, not UTF-16 units', () => {
    expect(feedbackMessageLength('🎬é')).toBe(2);
    expect(MAX_FEEDBACK_MESSAGE_LENGTH).toBe(2000);
  });
});

describe('isEmailShaped', () => {
  it('accepts something@something.something', () => {
    expect(isEmailShaped('ana@example.com')).toBe(true);
    expect(isEmailShaped('a.b+c@mail.example.org')).toBe(true);
  });

  it('refuses what the database refuses', () => {
    expect(isEmailShaped('ana@example')).toBe(false);
    expect(isEmailShaped('ana example@mail.com')).toBe(false);
    expect(isEmailShaped('ana@@example.com')).toBe(false);
    expect(isEmailShaped('')).toBe(false);
    expect(isEmailShaped(`${'a'.repeat(243)}@example.com`)).toBe(false);
    expect(isEmailShaped(`${'a'.repeat(242)}@example.com`)).toBe(true);
  });
});

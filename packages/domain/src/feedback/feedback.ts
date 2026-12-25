export const MAX_FEEDBACK_MESSAGE_LENGTH = 2000;

const EDGE_WHITESPACE = /^[ \t\r\n]+|[ \t\r\n]+$/g;
const EMAIL_SHAPE = /^[^@ \t\n\v\f\r]+@[^@ \t\n\v\f\r]+\.[^@ \t\n\v\f\r]+$/;
const MAX_EMAIL_LENGTH = 254;

export function storedFeedbackMessage(typed: string): string {
  return typed.replace(EDGE_WHITESPACE, '');
}

export function feedbackMessageLength(stored: string): number {
  return Array.from(stored).length;
}

export function isEmailShaped(typed: string): boolean {
  return Array.from(typed).length <= MAX_EMAIL_LENGTH && EMAIL_SHAPE.test(typed);
}

import { resolveScheme } from 'expo-linking';

const CONFIRM_PATH = 'confirm';

export function confirmationUrl(): string {
  return `${resolveScheme({})}://${CONFIRM_PATH}`;
}

import { resolveScheme } from 'expo-linking';

/** The confirm screen's route, `app/(auth)/confirm.tsx`. */
const CONFIRM_PATH = 'confirm';

/**
 * Where the confirmation e-mail's link leads back to: the confirm screen of the running
 * build, by its own URL scheme (app.config.js gives each build its own). Built from the
 * scheme alone: `Linking.createURL` would put a dev build's development server in it.
 */
export function confirmationUrl(): string {
  return `${resolveScheme({})}://${CONFIRM_PATH}`;
}

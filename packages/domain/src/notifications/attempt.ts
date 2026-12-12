export type PushRegistrationResult =
  | 'registered'
  | 'not-a-device'
  | 'no-project-id'
  | 'permission-denied'
  | 'write-failed'
  | 'error';

export interface PushRegistrationEnv {
  isDevice: boolean;
  projectId: string | undefined;
  getPermissions: () => Promise<{ granted: boolean }>;
  requestPermissions: () => Promise<{ granted: boolean }>;
  /** Android needs a channel before a token can be issued; a no-op elsewhere. */
  prepareChannel: () => Promise<void>;
  getToken: (projectId: string) => Promise<string>;
  saveToken: (token: string) => Promise<{ error: unknown }>;
}

export async function attemptPushRegistration(
  env: PushRegistrationEnv,
): Promise<PushRegistrationResult> {
  try {
    if (!env.isDevice) return 'not-a-device';
    if (!env.projectId) return 'no-project-id';

    const existing = await env.getPermissions();
    const granted = existing.granted || (await env.requestPermissions()).granted;
    if (!granted) return 'permission-denied';

    await env.prepareChannel();

    const token = await env.getToken(env.projectId);
    const { error } = await env.saveToken(token);
    return error ? 'write-failed' : 'registered';
  } catch (_e) {
    return 'error';
  }
}

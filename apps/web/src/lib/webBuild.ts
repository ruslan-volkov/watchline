import type { AppEnv } from '@watchline/client';

import { appEnvFrom } from './posthogConfig';

export interface WebBuild {
  release: string;
  appEnv: AppEnv;
}

export function webBuildFrom(env: {
  DEV: boolean;
  VITE_RELEASE?: string;
  VITE_APP_ENV?: string;
}): WebBuild {
  return {
    release: env.VITE_RELEASE ?? 'unknown',
    appEnv: appEnvFrom(env.VITE_APP_ENV, env.DEV) ?? 'development',
  };
}

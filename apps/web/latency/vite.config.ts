import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';

import { readLatencyConfig } from './config';

const webDir = fileURLToPath(new URL('..', import.meta.url));

export default defineConfig(({ mode }) => {
  const config = readLatencyConfig(loadEnv(mode, webDir, 'LATENCY_'));
  return {
    root: fileURLToPath(new URL('.', import.meta.url)),
    envDir: webDir,
    define: { __LATENCY_CONFIG__: JSON.stringify(config) },
    server: { host: true, port: 5174, strictPort: true },
  };
});

import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';

import { readLatencyConfig } from './config';

// The latency page's own dev server, apart from the web app: its root is this folder, so
// the app's build never sees it. It reads LATENCY_* from the environment or from
// apps/web/.env.latency, and hands them to the page. See README.md.
const webDir = fileURLToPath(new URL('..', import.meta.url));

export default defineConfig(({ mode }) => {
  const config = readLatencyConfig(loadEnv(mode, webDir, 'LATENCY_'));
  return {
    root: fileURLToPath(new URL('.', import.meta.url)),
    envDir: webDir,
    define: { __LATENCY_CONFIG__: JSON.stringify(config) },
    // On the local network too, so a phone on the laptop's hotspot can open it.
    server: { host: true, port: 5174, strictPort: true },
  };
});

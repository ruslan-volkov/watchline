import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: {
    'import.meta.env.VITE_RELEASE': JSON.stringify(process.env.GITHUB_SHA ?? 'local'),
  },
  build: {
    sourcemap: true,
    assetsInlineLimit: (file) => (file.endsWith('.woff2') ? false : undefined),
  },
});

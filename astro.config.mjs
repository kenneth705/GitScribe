import { defineConfig } from 'astro/config';
import react from '@astrojs/react';

export default defineConfig({
  output: 'static',
  integrations: [react()],
  build: { format: 'file' },
  devToolbar: { enabled: false },
  vite: { build: { chunkSizeWarningLimit: 2000 } },
});

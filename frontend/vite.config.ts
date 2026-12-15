import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from 'tailwindcss';
import autoprefixer from 'autoprefixer';
import { fileURLToPath } from 'node:url';

const frontendRoot = fileURLToPath(new URL('.', import.meta.url));
const publicDir = fileURLToPath(new URL('../public', import.meta.url));

export default defineConfig({
  root: frontendRoot,
  plugins: [react()],
  css: { postcss: { plugins: [tailwindcss({ config: fileURLToPath(new URL('./tailwind.config.js', import.meta.url)) }), autoprefixer()] } },
  build: { outDir: publicDir, emptyOutDir: false },
  server: {
    port: 5173,
    proxy: {
      '/simulate': 'http://localhost:4100',
      '/healthz': 'http://localhost:4100',
      '/vendor': 'http://localhost:4100',
    },
  },
});

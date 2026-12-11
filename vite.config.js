import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Saudvex — Vite 6 SPA dev server.
// Storefront runs on :3000, API is proxied to the Node server on :3001.
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 3000,
    strictPort: false,
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
  preview: {
    host: true,
    port: 3000,
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    chunkSizeWarningLimit: 1200,
  },
});

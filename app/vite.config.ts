import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig(({ mode }) => ({
  // Use relative base so built assets resolve under file:// in Electron
  base: './',
  plugins: [
    react(),
    {
      name: 'dev-csp-connect-src',
      transformIndexHtml(html) {
        if (mode !== 'development') {
          return html;
        }
        return html.replace(
          "connect-src 'self'",
          "connect-src 'self' http://localhost:5173 ws://localhost:5173"
        );
      }
    }
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@common': path.resolve(__dirname, './common')
    }
  },
  build: {
    outDir: 'dist-renderer',
    emptyOutDir: true
  },
  server: {
    port: 5173,
    strictPort: true
  }
}));

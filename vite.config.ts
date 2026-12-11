import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  root: 'web',
  plugins: [react()],
  build: {
    outDir: '../public',
    emptyOutDir: true,
    sourcemap: false,
  },
  server: {
    proxy: {
      '/api': 'http://127.0.0.1:8791',
      '/mcp': 'http://127.0.0.1:8791',
      '/widget': 'http://127.0.0.1:8791',
      '/health': 'http://127.0.0.1:8791',
    },
  },
});

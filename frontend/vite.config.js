import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5175,
    proxy: {
      '/ws': { target: 'ws://127.0.0.1:8005', ws: true },
    },
  },
});

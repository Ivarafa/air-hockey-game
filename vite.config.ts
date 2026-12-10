import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    proxy: {
      '/ws': { target: `ws://localhost:${process.env.PORT ?? 8080}`, ws: true },
    },
  },
});

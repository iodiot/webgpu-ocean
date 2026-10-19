import { defineConfig } from 'vite';

export default defineConfig({
  base: '/webgpu-ocean/',
  // three.webgpu alone is ~900 kB, no point splitting a one-page demo
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 },
});

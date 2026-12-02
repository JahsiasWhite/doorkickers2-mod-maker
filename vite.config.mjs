import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { port: 3000 },
  preview: { port: 3000 },
  // Same output folder as before, so hosting settings don't change
  build: { outDir: 'build' },
  test: {
    globals: true,
    // DOMParser and other browser APIs used by the XML code
    environment: 'jsdom',
    include: ['src/**/*.test.js'],
  },
});

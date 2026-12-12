import { defineConfig } from 'vite';

// Relative base so the static build works from any path (GitHub Pages, a sub-folder, or file hosting).
export default defineConfig({
  base: './',
  // three.js is one lazily loaded ~650 kB chunk, fetched only when an exhibition opens.
  build: { target: 'es2022', chunkSizeWarningLimit: 700 },
});

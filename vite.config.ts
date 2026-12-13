import { defineConfig } from 'vite';

// Relative base so the static build works from any path (GitHub Pages project sites, a sub-folder, file hosting).
export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    // Fonts, the GLB and media are fetched by URL; never inline them into JS or CSS as base64.
    assetsInlineLimit: 0,
    // three.js core (WebGLRenderer, shader library) minifies to ~572 kB and is one module, so no split can make
    // that chunk smaller. The warning limit sits just above it, so any other chunk that grows that large warns.
    chunkSizeWarningLimit: 600,
    rolldownOptions: {
      output: {
        // three.js changes only when the dependency is upgraded, so it gets its own chunks: a site update
        // re-downloads only the small app chunks, and the vendor chunks revalidate from cache (304).
        // Everything here stays behind the lazy import('./viewer'): nothing of three.js is on the first load.
        codeSplitting: {
          groups: [
            // Core first: a group also captures its modules' dependencies, so were the addons matched first
            // they would pull the core into their chunk.
            { name: 'three', test: /node_modules[\\/]three[\\/]build[\\/]/, priority: 20 },
            { name: 'three-addons', test: /node_modules[\\/]three[\\/]examples[\\/]/, priority: 10 },
          ],
        },
      },
    },
  },
});

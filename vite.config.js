import { defineConfig } from 'vite';
import { systemMeta } from './tools/vite-plugin-system-meta.mjs';

export default defineConfig({
  publicDir: 'public',
  plugins: [systemMeta()],
  build: {
    outDir: 'build/',
    emptyOutDir: true,
    minify: true,
    sourcemap: true,
    lib: {
      name: 'ewhen',
      entry: 'src/module/ewhen.js',
      formats: ['es'],
      fileName: () => 'module/ewhen.js',
      cssFileName: 'styles/ewhen',
    },
    rolldownOptions: {
      // Foundry serves these URLs at runtime, relative to the emitted styles/ewhen.css.
      external: [/^\.\.\/assets\//],
      output: {
        chunkFileNames: 'module/[name]-[hash].js',
        // Foundry persists sheet identifiers derived from class names.
        keepNames: true,
      },
    },
  },
});

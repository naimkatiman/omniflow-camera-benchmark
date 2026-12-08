/**
 * Library build of the world kit (src/kit): the twin's scene code as one plain ES module for the pages that are not
 * the React app. `three` is not bundled: the bare import is rewritten to the copy the pages already ship beside the
 * module. Run through scripts/build-kit.mjs (npm run build:kit), which also copies the figure files and checks the output.
 */
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

export const KIT_FILE = 'omniflow-world.js'
export const THREE_BESIDE = './vendor/three.module.js'

export default defineConfig({
  // Nothing from public/ is copied: the output directory is inside it.
  publicDir: false,
  base: './',
  build: {
    target: 'es2022',
    outDir: 'public/shell',
    emptyOutDir: false,
    copyPublicDir: false,
    sourcemap: false,
    lib: { entry: fileURLToPath(new URL('./src/kit/index.ts', import.meta.url)), formats: ['es'], fileName: () => KIT_FILE },
    rollupOptions: {
      external: ['three'],
      output: { paths: { three: THREE_BESIDE }, codeSplitting: false },
    },
  },
})

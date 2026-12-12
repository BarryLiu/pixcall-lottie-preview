import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import { viteStaticCopy } from 'vite-plugin-static-copy'

export default defineConfig({
  base: './',
  plugins: [
    viteStaticCopy({
      targets: [
        { src: 'manifest.json', dest: '.' },
        { src: 'LICENSE', dest: '.' },
        { src: 'icons/*.png', dest: 'icons' },
        { src: 'l10n/*.json', dest: 'l10n' },
      ],
    }),
  ],
  build: {
    modulePreload: false,
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        inspector: resolve(__dirname, 'inspector.html'),
        batch: resolve(__dirname, 'batch.html'),
      },
      output: {
        manualChunks: undefined,
      },
    },
  },
})

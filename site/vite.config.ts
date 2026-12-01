import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { docsEntries, docsMarkdown, docsPaths } from './docs/markdown.ts'
import { appEntries, siteSearch } from './search.ts'

export default defineConfig({
  plugins: [react(), docsMarkdown(), siteSearch(docsPaths)],
  resolve: {
    // Render with the library source in this repo, so every style on main shows up.
    alias: { palletface: fileURLToPath(new URL('../src/index.ts', import.meta.url)) },
  },
  server: { fs: { allow: ['..'] } },
  // prototype.html is served by `npm run dev` for design reference.
  build: { rollupOptions: { input: [...appEntries, ...docsEntries] } },
})

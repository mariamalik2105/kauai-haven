import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// BASE_PATH lets the game be hosted under a sub-path, e.g. BASE_PATH=/kauai-haven/ npm run build
export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  plugins: [react()],
  build: {
    // Phaser alone is ~1.2 MB minified; it is split into its own lazily loaded chunk.
    chunkSizeWarningLimit: 1500,
  },
})

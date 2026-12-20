import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

process.env.VITE_COMMIT_SHA ??= 'dev'

export default defineConfig({
  base: process.env.BASE_PATH ?? '/sea-salt-paper-game/',
  plugins: [react()],
  server: {
    proxy: {
      '/api': { target: process.env.GAME_SERVER ?? 'http://localhost:8787', ws: true },
    },
  },
  test: {
    include: ['src/**/*.test.ts', 'worker/**/*.test.ts'],
  },
})

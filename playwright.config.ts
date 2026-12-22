import { defineConfig } from '@playwright/test'

const PORT = 5199

export default defineConfig({
  testDir: 'e2e',
  timeout: 30_000,
  use: { baseURL: `http://localhost:${PORT}`, channel: 'chrome' },
  projects: [
    { name: 'laptop', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'phone', use: { viewport: { width: 375, height: 812 } } },
  ],
  webServer: [
    {
      command: `node node_modules/vite/bin/vite.js --port ${PORT} --strictPort`,
      port: PORT,
      env: { AI_MODE: 'mock' },
    },
    { command: 'npm run build && npm run preview -- --port 5197 --strictPort', port: 5197 },
  ],
})

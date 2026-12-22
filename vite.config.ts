import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { apiPlugin } from './dev/apiPlugin.ts'
import vercel from './vercel.json' with { type: 'json' }

export default defineConfig({
  plugins: [react(), apiPlugin()],
  // `npm run preview` answers with the same security headers as the live site.
  preview: { headers: Object.fromEntries(vercel.headers[0]!.headers.map(({ key, value }) => [key, value])) },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test/setup.ts',
    include: ['src/**/*.test.{ts,tsx}', 'server/**/*.test.ts'],
  },
})

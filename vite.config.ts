import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { apiPlugin } from './dev/apiPlugin.ts'
import vercel from './vercel.json' with { type: 'json' }

export default defineConfig({
  plugins: [react(), apiPlugin()],
  // Lets the browser model use more than one thread, as on the live site.
  server: { headers: { 'Document-Isolation-Policy': 'isolate-and-credentialless' } },
  // `npm run preview` answers with the same security headers as the live site.
  preview: { headers: Object.fromEntries(vercel.headers[0]!.headers.map(({ key, value }) => [key, value])) },
  test: {
    globals: true,
    setupFiles: './src/test/setup.ts',
    // Starting jsdom is most of the test time, so only screens get it. Another test
    // that needs a page starts with `// @vitest-environment jsdom`.
    projects: [
      { extends: true, test: { name: 'screens', environment: 'jsdom', include: ['src/**/*.test.tsx'] } },
      { extends: true, test: { name: 'logic', environment: 'node', include: ['src/**/*.test.ts', 'server/**/*.test.ts'] } },
    ],
  },
})

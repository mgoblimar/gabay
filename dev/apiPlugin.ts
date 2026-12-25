import type { IncomingMessage } from 'node:http'
import { loadEnv, type Plugin } from 'vite'

/** Runs the functions in api/ during `npm run dev`, the way Vercel does online. */
export function apiPlugin(): Plugin {
  return {
    name: 'gabay-api',
    apply: 'serve',
    configureServer(server) {
      for (const [key, value] of Object.entries(loadEnv(server.config.mode, server.config.root, 'AI_'))) {
        process.env[key] ??= value
      }
      server.middlewares.use(async (req, res, next) => {
        const route = /^\/api\/(outline|note|cards|simplify|missed|tidy|spot|hello)$/.exec(req.url ?? '')?.[1]
        if (!route || req.method !== 'POST') return next()
        try {
          const { POST } = await server.ssrLoadModule(`/api/${route}.ts`)
          const response: Response = await POST(await toRequest(req))
          res.writeHead(response.status, Object.fromEntries(response.headers))
          res.end(await response.text())
        } catch (error) {
          // The page was closed. Vite would show the error over every other open page.
          if (req.destroyed && !req.complete) return
          next(error)
        }
      })
    },
  }
}

async function toRequest(req: IncomingMessage): Promise<Request> {
  const parts: Buffer[] = []
  for await (const part of req) parts.push(part as Buffer)
  return new Request(`http://localhost${req.url}`, { method: 'POST', body: Buffer.concat(parts) })
}

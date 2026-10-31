import { defineConfig, loadEnv, type Plugin, type ViteDevServer } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * No `npm run dev`, atende /api/rpc com o mesmo código da Vercel (api/rpc.ts),
 * usando o DATABASE_URL do .env local.
 */
function devApi(): Plugin {
  return {
    name: 'karlmoney-dev-api',
    configureServer(server: ViteDevServer) {
      const env = loadEnv(server.config.mode, process.cwd(), '')
      if (env.DATABASE_URL && !process.env.DATABASE_URL) process.env.DATABASE_URL = env.DATABASE_URL
      server.middlewares.use('/api/rpc', async (req, res) => {
        const chunks: Buffer[] = []
        for await (const chunk of req) chunks.push(chunk as Buffer)
        const mod = (await server.ssrLoadModule('/api/rpc.ts')) as { POST: (r: Request) => Promise<Response> }
        const response = await mod.POST(
          new Request('http://localhost/api/rpc', {
            method: req.method,
            headers: { 'content-type': 'application/json' },
            body: req.method === 'POST' ? Buffer.concat(chunks) : undefined,
          }),
        )
        res.statusCode = response.status
        response.headers.forEach((value, key) => res.setHeader(key, value))
        res.end(Buffer.from(await response.arrayBuffer()))
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), devApi()],
})

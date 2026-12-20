import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { createRequire } from 'node:module'
import { existsSync } from 'node:fs'
import { join } from 'node:path'

function attach(server) {
  const middleware = join(process.cwd(), '../backend/build/middleware.cjs')
  if (existsSync(middleware)) {
    const env = join(process.cwd(), '../backend/.env')
    if (existsSync(env)) process.loadEnvFile(env)
    const app = createRequire(import.meta.url)(middleware).local(join(process.cwd(), '../.railbuddy-data'))
    server.middlewares.use(app.handle)
    server.httpServer?.once('close', app.close)
  }
  const push = join(process.cwd(), '../backend/server/monitor.js')
  if (!existsSync(push) || !existsSync(join(process.cwd(), '../backend/node_modules/web-push'))) return
  const { monitor } = createRequire(import.meta.url)(push)
  const m = monitor(process.env.RAILBUDDY_DATA || join(process.cwd(), '../.railbuddy-data'))
  server.middlewares.use(m.handle)
  server.httpServer?.once('close', m.close)
}
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    { name: 'railbuddy-local-monitor', configureServer: attach, configurePreviewServer: attach },
  ],
  server: {
    fs: {
      allow: [process.cwd(), join(process.cwd(), '../backend/src/engine')],
      deny: [
        '.env',
        '.env.*',
        '*.{crt,pem}',
        '**/.git/**',
        '**/.railbuddy-data/**',
        '**/backend/.env*',
        '**/backend/.aws-sam/**',
        '**/backend/samconfig*',
      ],
    },
    watch: {
      ignored: [
        '**/.railbuddy-data/**',
        '**/backend/.env*',
        '**/backend/.aws-sam/**',
        '**/backend/samconfig*',
      ],
    },
    host: '127.0.0.1',
    cors: false,
  },
  preview: { host: '127.0.0.1', cors: false },
  base: './',
})

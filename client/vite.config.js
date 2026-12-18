import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { monitor } from './server/monitor.js'
import { join } from 'node:path'

function attach(server) {
  const m = monitor(process.env.RAILBUDDY_DATA || join(process.cwd(), '.railbuddy-data'))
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
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.railbuddy-data/**'] },
    watch: { ignored: ['**/.railbuddy-data/**'] },
    host: '127.0.0.1',
    cors: false,
  },
  preview: { host: '127.0.0.1', cors: false },
  base: './',
})

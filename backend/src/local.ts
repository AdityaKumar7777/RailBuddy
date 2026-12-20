import { mkdirSync, writeFileSync, readFileSync, renameSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { join } from 'node:path'
import { Service, response } from './service'
import { Railway } from './provider'
import type { Trip, Store } from './types'
export class FileStore implements Store {
  data: Record<string, any> = {}
  file: string
  constructor(dir: string) {
    mkdirSync(dir, { mode: 0o700, recursive: true })
    this.file = join(dir, 'journeys.json')
    if (existsSync(this.file)) this.data = JSON.parse(readFileSync(this.file, 'utf8'))
    // Carry existing static timetables into the one-day cache, measured from the original fetch.
    for (const [key, entry] of Object.entries(this.data)) {
      if (entry.cachedAt || !entry.ttl) continue
      const lifetime = key.startsWith('CACHE/TrainSchedule/') ? 3600
        : key.startsWith('CACHE/TrainBetweenStation/') ? 1800 : 0
      if (!lifetime) continue
      entry.cachedAt = entry.ttl - lifetime
      entry.ttl = entry.cachedAt + 86400
    }
  }
  write(key: string, v: any) {
    const updated = { ...this.data, [key]: v }
    for (const [id, row] of Object.entries(updated))
      if (row.ttl && row.ttl <= Date.now() / 1000) delete updated[id]
    writeFileSync(this.file + '.tmp', JSON.stringify(updated), { mode: 0o600 })
    renameSync(this.file + '.tmp', this.file)
    this.data = updated
  }
  async get(pk: string, sk: string) {
    return this.data[pk + '/' + sk]
  }
  async list(pk: string) {
    return Object.values(this.data).filter((j) => j.pk === pk)
  }
  async due(now: number) {
    return Object.values(this.data).filter((j) => j.queue === 'ACTIVE' && j.due <= now)
  }
  async commit(j: Trip) {
    const k = j.pk + '/' + j.sk
    if ((this.data[k]?.version ?? 0) !== j.version - 1) return false
    this.write(k, j)
    return true
  }
  async cache(key: string, value: any, ttl: number) {
    if (key === 'incident') this.write('OPS/12002', { ...value, ttl })
    else this.write('CACHE/' + key, { value, ttl, cachedAt: Math.floor(Date.now() / 1000) })
  }
  async claim(k: string, seconds: number) {
    if (this.data['lock/' + k]?.ttl > Date.now() / 1000) return false
    this.write('lock/' + k, { ttl: Math.ceil(Date.now() / 1000) + seconds })
    return true
  }
}
export function local(dir: string) {
  const store = new FileStore(dir)
  const backend = new Service(
    store,
    new Railway(store, async () => process.env.RAILCORE_KEY?.trim() || process.env.RAIL_API_KEY?.trim() || ''),
    7000,
  )
  let busy = false
  const timer = setInterval(async () => {
    if (busy) return
    busy = true
    try {
      for (const j of await store.due(Date.now())) await backend.tick(j.pk, j.sk, j.version)
    } catch {
      console.error('Monitor update deferred')
    } finally {
      busy = false
    }
  }, 1000)
  timer.unref()
  async function handle(req: IncomingMessage, res: ServerResponse, next: () => void) {
    if (!req.url?.startsWith('/api/v1/')) return next()
    const host = req.headers.host || ''
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Content-Type', 'application/json')
    if (
      !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host) ||
      (req.headers.origin && req.headers.origin !== 'http://' + host)
    ) {
      res.writeHead(403).end('{}')
      return
    }
    const url = new URL(req.url, 'http://' + host)
    if (req.method === 'GET' && url.pathname === '/api/v1/health') {
      res.end(
        JSON.stringify({ ok: true, providerConfigured: !!(process.env.RAILCORE_KEY || process.env.RAIL_API_KEY), mode: 'local' }),
      )
      return
    }
    const key = req.headers.authorization?.match(/^Bearer ([a-zA-Z0-9_-]{32,128})$/)?.[1]
    if (!key) {
      res.writeHead(401).end('{"error":"Local session required."}')
      return
    }
    const actor = {
      sub: createHash('sha256').update(key).digest('hex'),
      admin: key === process.env.LOCAL_ADMIN_TOKEN,
    }
    try {
      let raw = ''
      req.setEncoding('utf8')
      for await (const chunk of req) {
        raw += chunk
        if (raw.length > 8192) {
          res.writeHead(413).end('{}')
          return
        }
      }
      const r = await response(
        backend,
        actor,
        req.method!,
        url.pathname,
        raw,
        Object.fromEntries(url.searchParams),
      )
      res.writeHead(r.statusCode).end(r.body)
    } catch {
      res.writeHead(400).end('{}')
    }
  }
  return { handle, close: () => clearInterval(timer) }
}

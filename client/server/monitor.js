import { readFileSync, writeFileSync, mkdirSync, renameSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import webpush from 'web-push'
import { advance, validWatch, snapshot } from '../src/features/trains/monitor.js'

const allowedPush = (sub) => {
  if (!sub) return false
  try {
    const u = new URL(sub.endpoint)
    return (
      u.protocol === 'https:' &&
      !u.port &&
      !u.username &&
      !u.password &&
      /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)$/.test(
        u.hostname,
      ) &&
      typeof sub.keys?.auth === 'string' &&
      typeof sub.keys?.p256dh === 'string'
    )
  } catch {
    return false
  }
}
export function monitor(directory, send = webpush.sendNotification.bind(webpush)) {
  mkdirSync(directory, { recursive: true, mode: 0o700 })
  const file = join(directory, 'watches.json')
  const data = existsSync(file)
    ? JSON.parse(readFileSync(file, 'utf8'))
    : { keys: webpush.generateVAPIDKeys(), items: {} }
  function save() {
    writeFileSync(file + '.new', JSON.stringify(data), { mode: 0o600 })
    renameSync(file + '.new', file)
  }
  if (!existsSync(file)) save()
  function tick(now = Date.now()) {
    let dirty = false
    for (const [id, item] of Object.entries(data.items)) {
      if (now >= item.expires) {
        delete data.items[id]
        dirty = true
        continue
      }
      const before = item.state
      const next = advance(item.watch, before, now, item.disruption)
      if (JSON.stringify(before) === JSON.stringify(next)) continue
      dirty = true
      item.state = next
      const event = next.events[0]
      if (item.sub && event && event !== before?.events[0]) {
        const sub = item.sub
        Promise.resolve()
          .then(() =>
            send(sub, JSON.stringify(event), {
              TTL: 90,
              urgency: 'high',
              vapidDetails: { subject: 'mailto:demo@railbuddy.example', ...data.keys },
            }),
          )
          .catch(() => {
            if (item.sub === sub) {
              item.sub = null
              save()
            }
          })
      }
    }
    if (dirty) save()
  }
  const timer = setInterval(tick, 1000)
  timer.unref()
  async function handle(req, res, next) {
    if (req.url !== '/api/fog') return next()
    function reply(code, body) {
      res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      res.end(JSON.stringify(body))
    }
    if (
      !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.headers.host) ||
      (req.headers.origin &&
        req.headers.origin !== 'http://' + req.headers.host &&
        req.headers.origin !== 'https://' + req.headers.host)
    )
      return reply(403, {})
    if (req.method === 'GET') return reply(200, { key: data.keys.publicKey })
    if (req.method !== 'POST' || req.headers['content-type'] !== 'application/json')
      return reply(400, {})
    try {
      let body = ''
      req.setEncoding('utf8')
      for await (const chunk of req) {
        body += chunk
        if (body.length > 12000) return reply(413, {})
      }
      const { id, action, watch, subscription, installation, disruption } = JSON.parse(body)
      const validId = (value) => typeof value === 'string' && /^[a-f0-9-]{36}$/.test(value)
      if (!validId(id) || !validId(installation)) return reply(400, {})
      const now = Date.now()
      let item = data.items[id]
      if (action === 'stop') {
        delete data.items[id]
        save()
        return reply(200, { stopped: true })
      }
      if (action === 'ops') {
        if (!Number.isSafeInteger(disruption) || disruption < 0 || disruption > now + 60000)
          return reply(400, {})
        for (const i of Object.values(data.items))
          if (i.installation === installation) i.disruption = disruption
        tick(now)
        save()
        return reply(200, { ok: true })
      }
      if (action === 'watch') {
        if (
          !validWatch(watch, now) ||
          !watch.enabled ||
          !Number.isSafeInteger(disruption) ||
          disruption < 0 ||
          disruption > now + 60000
        )
          return reply(400, {})
        if (!item && Object.keys(data.items).length >= 100) return reply(429, {})
        if (subscription && !allowedPush(subscription)) return reply(400, {})
        if (subscription)
          for (const i of Object.values(data.items))
            if (i.sub?.endpoint === subscription.endpoint) i.sub = null
        item = data.items[id] = {
          installation,
          watch,
          disruption,
          expires: now + 4 * 3600000,
          state: watch.replayAt && watch.replayAt !== item?.watch.replayAt ? undefined : item?.state,
          sub: subscription === undefined ? item?.sub : subscription,
        }
        save()
      } else if (action !== 'read') return reply(400, {})
      tick(now)
      if (!data.items[id]) return reply(404, {})
      const { plan } = snapshot(item.watch, now, item.disruption)
      reply(200, {
        events: item.state.events,
        push: !!item.sub,
        status: plan.status,
        best: plan.best?.id,
        expires: item.expires,
      })
    } catch {
      return reply(400, { error: 'Invalid demo request' })
    }
  }
  return { handle, tick, close: () => clearInterval(timer) }
}

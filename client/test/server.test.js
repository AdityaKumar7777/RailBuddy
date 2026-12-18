import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { monitor } from '../server/monitor.js'
import { createWatch } from '../src/features/trains/monitor.js'
import { example } from '../src/features/trains/connection.js'
async function setup(t) {
  const dir = mkdtempSync(join(tmpdir(), 'railbuddy-unit-'))
  const sent = []
  const start = () => monitor(dir, async (sub, body) => sent.push(JSON.parse(body)))
  let m = start()
  const server = createServer((req, res) => m.handle(req, res))
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  t.after(() => {
    m.close()
    server.close()
    rmSync(dir, { recursive: true, force: true })
  })
  const id = randomUUID(),
    installation = randomUUID()
  async function call(action, data = {}) {
    const r = await fetch('http://127.0.0.1:' + server.address().port + '/api/fog', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id, installation, action, disruption: 0, ...data }),
    })
    return { status: r.status, ...(await r.json()) }
  }
  return {
    call,
    sent,
    tick: (now) => m.tick(now),
    restart: () => {
      m.close()
      m = start()
    },
  }
}
test('Monitor validates data, isolates watches, persists and stops on request', async (t) => {
  const { call, restart } = await setup(t)
  const watch = createWatch(example(), Date.now(), true)
  assert.equal((await call('watch', { watch: { ...watch, values: { age: 1 } } })).status, 400)
  assert.equal(
    (await call('watch', { watch, subscription: { endpoint: 'http://example.com' } })).status,
    400,
  )
  assert.equal((await call('watch', { watch })).status, 'Safe')
  restart()
  assert.equal((await call('read', { id: randomUUID() })).status, 404)
  assert.equal((await call('read')).best, '22436')
  assert.ok((await call('stop')).stopped)
  assert.equal((await call('read')).status, 404)
})
test('While client is closed the server evaluates every stage and sends once per change through a mock', async (t) => {
  const { call, tick, sent } = await setup(t)
  const now = Date.now()
  const watch = createWatch(example(), now, true)
  watch.replayAt = now
  const subscription = {
    endpoint: 'https://fcm.googleapis.com/fake',
    keys: { auth: 'stub', p256dh: 'stub' },
  }
  await call('watch', { watch, subscription })
  for (let i = 0; i <= 32; i++) tick(now + i * 1000)
  await new Promise((r) => setImmediate(r))
  assert.deepEqual(
    sent.map((e) => e.reason),
    ['Uncertain', 'High risk', 'Backup updated', 'Platform changed'],
  )
  tick(now + 5 * 3600000)
  assert.equal((await call('read')).status, 404)
})
test('Dispatcher can affect a specific browser installation while the passenger page is closed', async (t) => {
  const { call } = await setup(t)
  const watch = createWatch(example('12002'), Date.now(), true)
  await call('watch', { watch })
  await call('ops', { disruption: Date.now(), installation: randomUUID() })
  assert.notEqual((await call('read')).status, 'High risk')
  await call('ops', { disruption: Date.now() })
  assert.equal((await call('read')).status, 'High risk')
})

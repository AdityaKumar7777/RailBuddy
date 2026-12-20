import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
const base = process.env.API_BASE || 'http://127.0.0.1:8787/api/v1'
const token = randomUUID()
const api = async (path = '', method = 'GET', payload, expected = 200, id = token) => {
  const r = await fetch(base + '/journeys' + path, {
    method,
    headers: { authorization: 'Bearer ' + id, 'content-type': 'application/json' },
    body: payload ? JSON.stringify(payload) : undefined,
  })
  assert.equal(
    r.status,
    expected,
    'Unexpected response to ' +
      method +
      ' ' +
      path +
      '. Check API_BASE and whether the backend is running.',
  )
  return r.json()
}
if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+\/api\/v1$/.test(base))
  throw Error('Smoke test requires the loopback server.')
const j = await api('', 'POST', {
  mode: 'demo',
  incoming: '11072',
  final: '12004',
  to: 'AGC',
  date: '2026-12-18',
  replay: true,
})
const p = '/' + j.id
try {
  assert.equal(j.result.status, 'Safe')
  await api(p, 'GET', null, 404, randomUUID())
  for (const status of ['Uncertain', 'High risk', 'High risk', 'Safe']) {
    const row = await api(p + '/next', 'POST', {})
    assert.equal(row.result.status, status)
    console.log(status, row.result.options[0]?.id)
  }
  assert.equal((await api(p + '/alerts')).length, 4)
} finally {
  await api(p, 'DELETE')
}
await api(p, 'GET', null, 404)
console.log('PASS • local API, replay, privacy, inbox and stop')

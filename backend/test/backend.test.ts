import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { FileStore } from '../src/local'
import { Railway, leg, route, observation, endpoint } from '../src/provider'
import { Service, response } from '../src/service'
import { providerPlan, stale } from '../src/decision'
import { schema, type Live, type Trip, midnight, min } from '../src/types'
import { api } from '../src/cloud'
const user = { sub: 'one', admin: false },
  root = '/api/v1/journeys'
const input = {
  mode: 'demo',
  incoming: '11072',
  final: '12004',
  date: '2026-12-18',
  to: 'AGC',
  replay: true,
}
function asJourney(value: unknown): Trip {
  assert.ok(value && typeof value === 'object' && 'version' in value && 'result' in value)
  return value as Trip
}
function setup(t: any) {
  const dir = mkdtempSync(join(tmpdir(), 'railbuddy-test-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const db = new FileStore(dir),
    rail = new Railway(db, async () => '')
  let at = Date.now()
  const app = new Service(db, rail, 7000, () => at)
  return {
    db,
    app,
    dir,
    rail,
    step: () => {
      at += 8000
    },
  }
}
test('Replay persists and concurrent ticks only commit once', async (t) => {
  const { app, step, dir } = setup(t)
  let j = asJourney(await app.handle(user, 'POST', root, input))
  for (let n = 1; n <= 4; n++) {
    step()
    await Promise.allSettled([app.tick(j.pk, j.sk, j.version), app.tick(j.pk, j.sk, j.version)])
    j = await new FileStore(dir).get(j.pk, j.sk)
    assert.equal(j.version, n + 1)
    assert.equal(j.alerts.length, n)
  }
  assert.equal(j.result.status, 'Safe')
  assert.equal(j.due, undefined)
})
test('Journey owner, input validation, Cognito claim and admin guards', async (t) => {
  const { app } = setup(t)
  const j = asJourney(await app.handle(user, 'POST', root, input))
  const p = root + '/' + j.id
  assert.equal((await response(app, { sub: 'two', admin: false }, 'GET', p, '')).statusCode, 404)
  assert.equal(
    (await response(app, user, 'POST', root, JSON.stringify({ ...input, sub: 'two' }))).statusCode,
    400,
  )
  assert.equal(
    (await response(app, user, 'POST', '/api/v1/admin/incident', '{"on":true}')).statusCode,
    403,
  )
  assert.equal((await api({ requestContext: {} })).statusCode, 401)
  assert.equal(
    (await api({ requestContext: { authorizer: { jwt: { claims: { sub: 'one', token_use: 'id' } } } } }))
      .statusCode,
    401,
  )
  assert.equal((await response(app, user, 'POST', root, '{')).statusCode, 400)
  await app.handle(user, 'DELETE', p)
  assert.equal((await response(app, user, 'GET', p, '')).statusCode, 404)
})
test('Provider failure cannot return demo data or credentials', async (t) => {
  const { rail, db } = setup(t)
  await assert.rejects(rail.get('status', { train: '11072', date: input.date }), /key is missing/)
  const bad = new Railway(
    db,
    async () => 'fixture-secret',
    async (url) => {
      throw Error(String(url))
    },
  )
  await assert.rejects(
    bad.get('schedule', { train: '11072' }),
    (e) => !String(e).includes('fixture-secret'),
  )
  assert.throws(() => endpoint('schedule', { train: 'invalid' }))
  assert.throws(() => endpoint('seats', { train: '12004', from: 'NDLS', to: 'AGC' }))
})
test('Duplicated railway reads share a cache and keep the original observation age', async (t) => {
  const { db } = setup(t)
  let calls = 0
  const api = new Railway(
    db,
    async () => 'test-token',
    async (url) => {
      calls++
      assert.match(String(url), /v2\/LiveTrainStatus.*Date\/20261218$/)
      return Response.json({
        lastUpdated: '2026-12-18T09:00:00+05:30',
        trainRoute: [{ stationCode: 'NDLS', arrivalDelay: 16 }],
      })
    },
  )
  const query = { train: '11072', date: input.date }
  const a = await api.get('status', query),
    b = await api.get('status', query)
  assert.equal(calls, 1)
  const stamp = Date.parse('2026-12-18T09:00:00+05:30')
  assert.equal(observation(a, 'NDLS', 'arrival', stamp).observed, stamp)
  assert.equal(observation(b, 'NDLS', 'arrival', stamp + 3 * min).observed, stamp)
})
test('Overnight timetable offsets, direction and intermediate stops', () => {
  const stops = route({
    Route: [
      { StationCode: 'AAA', DepartureTime: '23:00' },
      { StationCode: 'BBB', ArrivalTime: '01:30', DepartureTime: '01:40' },
      { StationCode: 'CCC', ArrivalTime: '03:15' },
    ],
  })
  assert.equal(leg(stops, 'AAA', 'BBB', input.date).arr, midnight(input.date) + 1530 * min)
  assert.throws(() => leg(stops, 'CCC', 'BBB', input.date))
})
test('Provider leg checks use both reports, age out and honour cancellation', async (t) => {
  const { rail } = setup(t)
  const i = schema.parse({
    incoming: input.incoming,
    final: input.final,
    to: input.to,
    date: input.date,
    mode: 'provider',
    from: 'NDLS',
    origin: 'BSB',
    firstRun: input.date,
    secondRun: input.date,
    walkMinutes: 13,
    ...{},
  } as any) as Live
  const when = midnight(i.date) + 570 * min
  let timed = true,
    cancel = false
  rail.get = async (kind, q) => {
    const first = q.train === '11072'
    if (kind === 'schedule')
      return {
        route: first
          ? [
              { stationCode: 'BSB', departure: '01:00' },
              { stationCode: 'NDLS', arrival: '09:35' },
            ]
          : [
              { stationCode: 'NDLS', departure: '10:25' },
              { stationCode: 'AGC', arrival: '12:37' },
            ],
      }
    if (kind === 'status')
      return {
        lastUpdated: timed ? when : undefined,
        cancelled: cancel && !first,
        route: [{ stationCode: 'NDLS', delay: first ? 15 : 10, platform: first ? 1 : 9 }],
      }
    return { trains: [] }
  }
  const r = await providerPlan(i, rail, when)
  assert.equal(r.status, 'Safe')
  assert.equal(r.destinationArrival, midnight(i.date) + 767 * min)
  assert.equal(stale(r, when + 60 * min).status, 'Uncertain')
  assert.equal((await providerPlan(i, rail, when + 40 * min)).status, 'Uncertain')
  assert.equal((await providerPlan(i, rail, when + 60 * min)).status, 'Check departure')
  timed = false
  assert.equal((await providerPlan(i, rail, when)).arrival, null)
  cancel = true
  assert.equal((await providerPlan(i, rail, when)).status, 'Cancelled')
})
test('Backups must cover the actual destination, muted watches keep evaluating', async (t) => {
  const { app, step } = setup(t)
  const j = asJourney(await app.handle(user, 'POST', root, { ...input, to: 'MTJ', replay: false }))
  const path = root + '/' + j.id
  assert.equal(j.result.options[0].id, '12420')
  assert.equal((await response(app, user, 'PUT', path + '/backup', '{"train":"22436"}')).statusCode, 422)
  const saved = asJourney(await app.handle(user, 'PUT', path + '/backup', { train: '12420' }))
  assert.equal(saved.pick, '12420')
  const m = asJourney(await app.handle(user, 'PUT', path + '/alerts', { enabled: false }))
  step()
  await app.tick(m.pk, m.sk, m.version)
  assert.equal(asJourney(await app.handle(user, 'GET', path)).version, m.version + 1)
})
test('Provider alternatives require the correct stop, walking buffer and fresh reports', async (t) => {
  const { rail } = setup(t)
  const i = schema.parse({
    mode: 'provider',
    incoming: '11072',
    final: '12004',
    origin: 'BSB',
    from: 'NDLS',
    to: 'MTJ',
    date: input.date,
    firstRun: input.date,
    secondRun: input.date,
    walkMinutes: 15,
  }) as Live
  const now = midnight(i.date) + 555 * min
  rail.get = async (kind, q) => {
    if (kind === 'between')
      return { trains: [{ number: '10001' }, { number: '10002' }, { number: '10003' }] }
    if (kind === 'schedule')
      return {
        route:
          q.train === '11072'
            ? [
                { code: 'BSB', departure: '01:00' },
                { code: 'NDLS', arrival: '09:35' },
              ]
            : [
                { code: 'NDLS', departure: q.train === '12004' ? '10:25' : '10:55' },
                { code: q.train === '10001' ? 'AGC' : 'MTJ', arrival: '12:30' },
              ],
      }
    return {
      lastUpdated: now - (q.train === '10002' ? 20 : 0) * min,
      route: [{ code: 'NDLS', platform: 2, delay: q.train === '11072' ? 45 : 0 }],
    }
  }
  const p = await providerPlan(i, rail, now)
  assert.equal(p.status, 'High risk')
  assert.deepEqual(
    p.options.map((o) => o.id),
    ['10003'],
  )
  assert.equal(p.options[0].seat, 'Unconfirmed')
  assert.equal((await providerPlan({ ...i, walkMinutes: 40 }, rail, now)).options.length, 0)
  assert.equal((await providerPlan(i, rail, now + 31 * min)).options.length, 0)
})

test('Quota fallback survives restarts, honors retry-after and isolates provider credentials', async t => {
  const { db } = setup(t)
  const calls: string[] = []
  const make = () => new Railway(db, async () => 'rk_first,rk_first\nsecond-token', async (url, options) => {
    calls.push(new URL(String(url)).hostname)
    if (calls.length === 1) {
      assert.equal(new Headers(options?.headers).get('X-RailCore-Key'), 'rk_first')
      return new Response(null, {status:429, headers:{'Retry-After':'3600'}})
    }
    assert.ok(String(url).includes('/apikey/second-token/'))
    assert.ok(!new Headers(options?.headers).has('X-RailCore-Key'))
    return Response.json({responseCode:200})
  })
  for (const train of ['11072','12565']) await make().get('schedule',{train})
  assert.deepEqual(calls,['ir.railcore.tech','api.indianrailapi.com','api.indianrailapi.com'])
})
test('Exhausted keys stop and invalid credentials do not rotate', async t => {
  const { db } = setup(t)
  let calls = 0
  const api = new Railway(db, async () => 'rk_one,rk_two', async () =>
    new Response(null,{status: ++calls === 1 ? 401 : 429}))
  await assert.rejects(api.get('schedule',{train:'11072'}),{status:401})
  assert.equal(calls,1)
  await assert.rejects(api.get('schedule',{train:'12565'}),{status:429})
  assert.equal(calls,3)
})

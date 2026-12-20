import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  journey,
  compareServices,
  segment,
  destinations,
  findIn,
  checkConnection,
  conditionsFor,
  example,
  validateTrip,
  walking,
  inbound,
  profiles,
  planned,
  connects,
} from '../src/features/trains/connection.js'
import { advance, createWatch, snapshot, validWatch } from '../src/features/trains/monitor.js'
import { evaluate } from '../src/features/trains/evaluate.js'
const trip = example('11072', '2026-12-18')
const check = (v = {}, t = {}) => checkConnection({ ...trip, ...t }, { ...conditionsFor(trip), ...v })

test('Fresh reports are useful and a one-hour-old report never shows safe', () => {
  assert.equal(check().status, 'Safe')
  assert.equal(check({ age: 60 }).status, 'Uncertain')
  assert.equal(check({ age: 30, secondDelay: 120 }).status, 'Uncertain')
  assert.ok(check({ age: 60 }).latest > check({ age: 16 }).latest)
  assert.ok(check({ trend: 12 }).latest > check().latest)
  assert.equal(check({ delay: 30 }).status, 'Tight')
  assert.equal(check({ delay: 45 }).status, 'High risk')
  assert.equal(check({ delay: 45, secondDelay: 30 }).status, 'Safe')
  assert.equal(check({ cancelled: true }).status, 'Cancelled')
})
test('An earlier arrival wins even if the departure is later. Preferences can change it.', () => {
  const p = check(),
    gomti = p.options.find((t) => t.id === '12420')
  assert.equal(p.best.id, '22436')
  assert.equal(gomti.arr - p.best.arr, 55)
  assert.equal(check({}, { priority: 'Lowest fare' }).best.id, '12420')
  assert.notEqual(check({ backupIssue: true }).best.id, '22436')
  assert.equal(check({ delay: 360 }).best, undefined)
})
test('Calendar, overnight rollover, wrong direction and unknown numbers', () => {
  assert.ok(validateTrip({ ...trip, final: '12033' }))
  assert.ok(validateTrip({ ...trip, incoming: '55555' }))
  assert.ok(validateTrip({ ...trip, final: '99999' }))
  assert.ok(validateTrip({ ...trip, date: '2026-02-30' }))
  const weekend = example('12952', '2026-12-19')
  assert.ok(validateTrip({ ...weekend, final: '20977' }))
  assert.ok(!checkConnection(weekend, conditionsFor(weekend)).options.some((t) => t.id === '20977'))
  const overnight = example('12230')
  assert.equal(overnight.nextDay, true)
  assert.equal(checkConnection(overnight, conditionsFor(overnight)).departure, 1462)
})
test('Platform assignment ignores passenger overrides, follows reported changes and station layout', () => {
  assert.equal(journey({ ...trip, platform: 7 }).platform, 1)
  assert.equal(check({ changed: true }).trip.departurePlatform, 2)
  assert.ok(check({ changed: true }).walk < check().walk)
  assert.ok(
    walking('NDLS', 2, 3, 'Light', 'Standard').walk < walking('NDLS', 1, 2, 'Light', 'Standard').walk,
  )
  assert.ok(check({ crowd: 'Heavy' }).walk > check().walk)
  for (const profile of profiles.slice(1)) assert.ok(check({}, { profile }).walk > check().walk)
})
test('Every supported trip ranks only reachable, matching services with available seats', () => {
  for (const a of inbound)
    for (const b of planned.filter((t) => connects(a, t)))
      for (const delay of [0, 35, 120, 300]) {
        const input = journey({ ...trip, incoming: a.id, final: b.id, to: b.defaultStop })
        const p = checkConnection(input, { ...conditionsFor(input), delay })
        for (const t of p.options) {
          assert.ok(t.dep > p.departure && t.dep > p.arrival)
          assert.equal(t.from, input.from)
          assert.equal(t.to, input.to)
          assert.notEqual(t.id, input.final)
          if (!t.available) assert.ok(!t.feasible)
        }
        if (p.best) assert.ok(p.best.available && p.best.spare >= 0)
      }
})
test('Replay alerts on changed backup at unchanged risk and on updated platform', () => {
  const w = createWatch(trip, 1000, true)
  w.replayAt = w.at
  let state
  for (let i = 0; i <= 28; i++) state = advance(w, state, 1000 + i * 1000)
  assert.deepEqual(
    state.events.map((e) => e.reason),
    ['Platform changed', 'Backup updated', 'High risk', 'Uncertain'],
  )
  assert.equal(snapshot(w, 29000).plan.status, 'Safe')
  assert.equal(advance({ ...w, enabled: false }, state, 30000).events.length, 0)
})
test('A single unsafe observation escalates immediately. Flicker cannot cause a recovery alert.', () => {
  const w = createWatch(trip, 1000, true)
  const danger = { ...w, values: { ...w.values, delay: 45 } }
  let s = advance(w, null, 1000)
  s = advance(danger, s, 2000)
  assert.equal(s.events.length, 1)
  s = advance(w, s, 3000)
  s = advance(danger, s, 5000)
  assert.equal(s.events.length, 1)
  s = advance(w, s, 7000)
  s = advance(w, s, 16000)
  assert.equal(s.events[0].reason, 'Connection recovered')
})
test('A saved backup that becomes inaccessible alerts even when original connection is safe', () => {
  const w = createWatch(trip, 1000, true)
  w.pick = '22436'
  const s = advance(w, null, 1000)
  w.values.backupIssue = true
  assert.equal(advance(w, s, 2000).events[0].reason, 'Saved train unavailable')
})
test('Repeatable benchmark accounts for every simulation and the same number of misses', () => {
  const r = evaluate()
  assert.deepEqual(evaluate(), r)
  for (const row of r.rows) assert.equal(row.caught + row.falseAlerts + row.missed + row.quiet, r.count)
  assert.equal(r.rows[0].caught + r.rows[0].missed, r.rows[1].caught + r.rows[1].missed)
  assert.ok(r.reachable <= r.offered && r.offered <= r.count)
})
test('A caution does not interrupt a comfortable transfer. Further silence can trigger a warning at unchanged status.', () => {
  const w = createWatch(trip, 1000, true)
  w.values.age = 30
  const p = snapshot(w, w.at).plan
  assert.equal(p.status, 'Uncertain')
  assert.equal(p.warn, false)
  const a = advance(w, {}, w.at)
  assert.equal(a.events.length, 0)
  const b = advance(w, a, w.at + 12 * 60000)
  assert.equal(b.events[0].reason, 'Uncertain')
  assert.equal(advance(w, b, w.at + 13 * 60000).events.length, 1)
})
test('Alighting station drives travel, price and arrival even when trains continue to another terminus', () => {
  const agra = check()
  const mathura = check({}, { to: 'MTJ' })
  assert.equal(agra.trip.terminus, 'GWL')
  assert.equal(agra.destinationArrival, 757)
  assert.equal(mathura.destinationArrival, 710)
  assert.equal(mathura.fare, 310)
  assert.equal(check({ secondDelay: 17 }, { to: 'MTJ' }).destinationArrival, 727)
  assert.equal(check({ cancelled: true }, { to: 'MTJ' }).destinationArrival, null)
  assert.ok(!mathura.options.some((t) => t.id === '22436'))
  assert.equal(mathura.best.id, '12420')
  assert.equal(mathura.best.terminus, 'AGC')
  assert.equal(mathura.best.arr, 759)
  assert.equal(mathura.best.fare, 140)
  assert.ok(mathura.options.some((t) => t.terminus === 'GWL'))
  assert.equal(agra.best.id, '22436')
})
test('Reject missing destinations and skipped stops, including server watch validation', () => {
  assert.ok(validateTrip({ ...trip, to: '' }))
  assert.ok(validateTrip({ ...trip, to: 'NDLS' }))
  assert.ok(validateTrip({ ...trip, to: 'MTJ', final: '22436' }))
  assert.ok(validateTrip({ ...trip, to: 'XXX' }))
  const w = createWatch(trip)
  const form = { ...trip, to: 'MTJ' }
  assert.equal(validWatch({ ...w, trip: { ...form, final: '22436' } }, Date.now()), false)
  const list = compareServices(form, w, w.values)
  assert.ok(list.every((item) => item.id !== '22436'))
  assert.equal(list.find((t) => t.id === '12314').reason, 'Sold out')
  assert.equal(list[0].arr, 710)
  assert.equal(list[0].fare, 310)
  assert.equal(compareServices(form, w, { ...w.values, secondDelay: 60 })[0].id, '12420')
})
test('All sample stops have valid fares and times, and only calling services are compared', () => {
  for (const a of inbound) {
    const w = createWatch(example(a.id, trip.date))
    for (const to of destinations(findIn(a.id), trip.date)) {
      const list = compareServices({ ...w.trip, to }, w, w.values)
      assert.ok(list.some((t) => t.available))
      for (const item of list) {
        const call = segment(
          planned.find((t) => t.id === item.id),
          to,
        )
        assert.ok(call.fare > 0)
        assert.equal(item.arr, item.dep + call.travel)
        if (a.id === '12230') assert.ok(item.arr > 1440)
      }
    }
  }
})

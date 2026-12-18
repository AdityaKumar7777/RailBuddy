import { example, conditionsFor, checkConnection, profiles } from './connection.js'

// Deterministic synthetic stress test. Outcomes are sampled separately from planner
// predictions. No route observations or field-calibrated parameters are used.
export function evaluate(seed = 42, count = 600) {
  const rand = (n) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return Math.floor((seed / 4294967296) * n)
  }
  const rows = ['Fixed rule', 'Fog Mode'].map((rule) => ({
    rule,
    caught: 0,
    falseAlerts: 0,
    missed: 0,
    quiet: 0,
  }))
  let offered = 0,
    reachable = 0
  for (let i = 0; i < count; i++) {
    const trip = example('11072', '2026-12-18')
    const profile = rand(4),
      crowd = rand(3)
    trip.profile = profiles[profile]
    const v = {
      ...conditionsFor(trip),
      age: rand(61),
      delay: rand(49),
      trend: rand(13),
      secondDelay: rand(21),
      crowd: ['Light', 'Normal', 'Heavy'][crowd],
    }
    const actualArrival = trip.due + v.delay + rand(1 + v.age) + rand(1 + v.trend)
    const pace = [0, 4, 8, 7][profile],
      congestion = [0, 2, 6][crowd]
    const actualWalk = 9 + rand(6) + pace + congestion
    const departure = 625 + v.secondDelay
    const miss = actualArrival + actualWalk > departure
    const result = checkConnection(trip, v)
    const baseline =
      departure - trip.due - v.delay - (11 + [-2, 0, 5][crowd]) - (v.age > 15 ? 5 : 0) < 10
    ;[baseline, result.warn].forEach((warn, k) => {
      rows[k][warn ? (miss ? 'caught' : 'falseAlerts') : miss ? 'missed' : 'quiet']++
    })
    if (result.best) {
      offered++
      // Independent toy station travel survey, one base interval per platform.
      const minutes =
        { 10: 11, 8: 9, 2: 5, 5: 7, 4: 7, 3: 5 }[result.best.pf] + rand(6) + pace + congestion
      if (actualArrival + minutes <= result.best.dep) reachable++
    }
  }
  return { count, rows, offered, reachable }
}

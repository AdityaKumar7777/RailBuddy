import { stations, time, simulatedTrain } from './model.js'

// Closed, illustrative network. A service has exactly one corridor and operating calendar.
// Minutes are relative to midnight at the transfer station, in IST.
export const inbound = [
  ['11072', 'Kamayani Express', 'BSB', 'NDLS', 1, 575, 15, 3],
  ['12002', 'Bhopal Shatabdi', 'BPL', 'NDLS', 1, 575, 35, 2],
  ['12302', 'Howrah Rajdhani', 'HWH', 'CNB', 3, 595, 25, 12],
  ['12952', 'Mumbai Rajdhani', 'CSMT', 'JP', 2, 650, 10, 8],
  ['12230', 'Lucknow Mail', 'LKO', 'NDLS', 6, 1420, 15, 2],
].map(([id, name, origin, from, platform, due, delay, age]) => ({
  id,
  name,
  origin,
  from,
  platform,
  due,
  delay,
  age,
}))
// Each call is [station, minutes from transfer, cumulative sample fare].
// The main timetable supplies the anchor stop. Some trains continue beyond it.
const calls = {
  12004: [
    ['MTJ', 85, 310],
    ['GWL', 265, 740],
  ],
  12420: [['MTJ', 119, 140]],
  22436: [['GWL', 202, 1050]],
  '04012': [['MTJ', 130, 120]],
  12780: [
    ['MTJ', 104, 195],
    ['GWL', 300, 510],
  ],
  12274: [['GWL', 285, 820]],
  12314: [['MTJ', 92, 470]],
  12320: [
    ['MTJ', 91, 160],
    ['GWL', 274, 455],
  ],
  12150: [['MTJ', 100, 170]],
  12152: [['MTJ', 90, 145]],
  12426: [['AWR', 160, 190]],
  12986: [['AWR', 142, 290]],
  12033: [['ALJN', 178, 310]],
  12559: [['ALJN', 198, 185]],
  12016: [['AWR', 100, 180]],
  12985: [['AWR', 110, 155]],
}
export const planned = [
  ['12004', 'Shatabdi Express', 'NDLS', 'AGC', 625, 132, 9, 470],
  ['12420', 'Gomti Express', 'NDLS', 'AGC', 640, 195, 10, 220],
  ['22436', 'Vande Bharat Express', 'NDLS', 'AGC', 665, 115, 8, 760],
  ['04012', 'Winter Special', 'NDLS', 'AGC', 654, 205, 2, 180, 'High', 'special'],
  ['12780', 'Goa Express', 'NDLS', 'AGC', 695, 180, 5, 320, 'High'],
  ['12274', 'Duronto Express', 'NDLS', 'AGC', 805, 166, 4, 550],
  ['12314', 'Rajdhani Express', 'NDLS', 'AGC', 856, 177, 8, 850, 'Medium', 'full'],
  ['12320', 'Taj Express', 'NDLS', 'AGC', 892, 157, 3, 280],
  ['12150', 'Agra Night Express', 'NDLS', 'AGC', 22, 175, 5, 290],
  ['12152', 'Yamuna Express', 'NDLS', 'AGC', 65, 160, 2, 260],
  ['12426', 'Jammu Mail', 'NDLS', 'JP', 655, 275, 2, 340],
  ['12986', 'Jaipur Double Decker', 'NDLS', 'JP', 700, 250, 4, 530],
  ['12033', 'Kanpur Shatabdi', 'CNB', 'NDLS', 652, 268, 6, 540],
  ['12559', 'Shiv Ganga Express', 'CNB', 'NDLS', 678, 308, 4, 320],
  ['12451', 'Shram Shakti Express', 'CNB', 'NDLS', 713, 290, 1, 390],
  ['12016', 'Ajmer Shatabdi', 'JP', 'NDLS', 695, 252, 3, 430],
  ['12985', 'Delhi Double Decker', 'JP', 'NDLS', 730, 260, 5, 380],
  ['20977', 'Delhi Vande Bharat', 'JP', 'NDLS', 765, 195, 1, 750, 'Low', 'weekdays'],
].map(([id, name, from, to, dep, travel, pf, fare, crowd = 'Low', tag]) => ({
  id,
  name,
  from,
  calls: [[to, travel, fare], ...(calls[id] || [])]
    .map(([code, minutes, price]) => ({ code, travel: minutes, fare: price }))
    .sort((a, b) => a.travel - b.travel),
  defaultStop: to,
  dep,
  pf,
  crowd,
  kind: tag === 'special' ? 'Special' : 'Express',
  special: tag === 'special',
  available: tag !== 'full',
  weekdays: tag === 'weekdays',
}))
export const stops = [
  ...stations,
  { code: 'MTJ', name: 'Mathura Jn' },
  { code: 'GWL', name: 'Gwalior Jn' },
  { code: 'AWR', name: 'Alwar Jn' },
  { code: 'ALJN', name: 'Aligarh Jn' },
]
export const stopName = (code) => stops.find((s) => s.code === code)?.name
export function segment(train, to) {
  const call = train?.calls.find((s) => s.code === to)
  if (!call) return null
  return { ...train, to, terminus: train.calls.at(-1).code, travel: call.travel, fare: call.fare }
}
export function connections(first, date) {
  return planned
    .filter((t) => connects(first, t) && runs(t, date, tomorrow(first, t)))
    .sort((a, b) => a.dep - b.dep)
}
export function destinations(first, date) {
  const routes = connections(first, date)
  return [...new Set(routes.filter((t) => t.available).flatMap((t) => t.calls.map((c) => c.code)))]
}

export const serviceName = (id) =>
  [...inbound, ...planned].find((t) => t.id === id)?.name || 'Unknown service'
export const day = (now = Date.now()) => new Date(now + 19800000).toISOString().slice(0, 10)
export const clock = (min) => {
  const h = Math.floor(min / 60) % 24,
    days = Math.floor(min / 1440)
  return (
    (h % 12 || 12) +
    ':' +
    String(min % 60).padStart(2, '0') +
    (h >= 12 ? ' PM' : ' AM') +
    (days ? ' (+' + days + 'd)' : '')
  )
}
export const profiles = ['Standard', 'With luggage', 'Slower pace', 'Step-free']
export const priorities = ['Earliest arrival', 'Lowest fare', 'Shortest walk', 'Most time to change']
export const findIn = (id) => inbound.find((t) => t.id === id)
export const findOut = (id) => planned.find((t) => t.id === id)
const tomorrow = (first, next) => first.due >= 1380 && next.dep < 180
export const connects = (first, next) =>
  first &&
  next &&
  first.from === next.from &&
  ((next.dep > first.due && next.dep - first.due <= 360) || tomorrow(first, next))
export function runs(t, date, nextDay) {
  const dow = new Date(Date.parse(date) + Number(nextDay) * 86400000).getUTCDay()
  return !t.weekdays || (dow > 0 && dow < 6)
}
export function example(id = '11072', date = day()) {
  const first = findIn(id)
  const train = connections(first, date).find((t) => t.available)
  return journey({
    incoming: id,
    final: train.id,
    to: train.defaultStop,
    date,
    profile: profiles[0],
    priority: priorities[0],
  })
}
export function validDate(date) {
  return (
    typeof date === 'string' &&
    /^\d{4}-\d\d-\d\d$/.test(date) &&
    Number.isFinite(Date.parse(date)) &&
    new Date(date).toISOString().slice(0, 10) === date
  )
}
export function validateTrip(trip) {
  const a = findIn(trip?.incoming),
    b = findOut(trip?.final)
  if (!a) return 'Choose a current train from the demo timetable.'
  if (!trip.to) return 'Choose the station where you want to get off.'
  if (!b) return 'Choose a connecting train from the demo timetable.'
  if (!connects(a, b)) return 'These trains do not connect within the demo transfer window.'
  if (!validDate(trip.date)) return 'Choose a valid transfer date.'
  if (!runs(b, trip.date, tomorrow(a, b)))
    return 'This service runs Monday to Friday. Pick a different date or train.'
  if (!segment(b, trip.to))
    return 'This train does not stop at your destination. Choose a matching train.'
  if (!profiles.includes(trip.profile) || !priorities.includes(trip.priority))
    return 'Check your walking and backup preferences.'
  return ''
}
export function journey(input) {
  const issue = validateTrip(input)
  if (issue) throw new Error(issue)
  const { incoming, final, date, profile, priority } = input
  const a = findIn(incoming),
    b = findOut(final)
  return {
    incoming,
    final,
    date,
    profile,
    priority,
    origin: a.origin,
    from: a.from,
    to: input.to,
    terminus: b.calls.at(-1).code,
    platform: a.platform,
    departurePlatform: b.pf,
    due: a.due,
    deadline: time(b.dep),
    nextDay: tomorrow(a, b),
  }
}

// Each group shares an island. Coordinates are walking minutes on the cross-station passage.
// Bridge and lift access include entry and exit. These are fictional layouts.
export const layouts = {
  NDLS: {
    islands: [[1], [2, 3], [4, 5], [6, 7], [8, 9], [10, 11], [12]],
    offset: [0, 1, 3, 4, 6, 7, 9],
    bridge: 5,
    lift: 9,
    alternate: 2,
    via: 'North footbridge',
  },
  CNB: {
    islands: [[1], [2, 3], [4, 5], [6, 7]],
    offset: [0, 2, 3, 6],
    bridge: 4,
    lift: 7,
    alternate: 1,
    via: 'Central footbridge',
  },
  JP: {
    islands: [[1], [2, 3], [4, 5], [6]],
    offset: [0, 2, 5, 6],
    bridge: 3,
    lift: 6,
    alternate: 4,
    via: 'East footbridge',
  },
}
export function walking(from, start, end, crowd, profile) {
  const graph = layouts[from],
    index = (p) => graph.islands.findIndex((group) => group.includes(p))
  const a = index(start),
    b = index(end),
    lift = profile === 'Step-free'
  if (a < 0 || b < 0) throw new Error('Platform missing from station layout')
  const base =
    a === b
      ? start === end
        ? 2
        : 3
      : Math.abs(graph.offset[a] - graph.offset[b]) + (lift ? graph.lift : graph.bridge)
  const time = Math.ceil(base * [1, 1.25, 1.55, 1.15][profiles.indexOf(profile)])
  const walk = time + { Light: 0, Normal: 1, Heavy: 5 }[crowd]
  const spread = (crowd === 'Heavy' ? 4 : 1) + (lift && a !== b ? 3 : 0)
  const via =
    start === end
      ? 'Same platform'
      : a === b
        ? 'Same island'
        : lift
          ? 'Lift & step-free passage'
          : graph.via
  return { walk, spread, via }
}
export function conditionsFor(trip, simulated = false) {
  const a = findIn(trip.incoming)
  const affected = Boolean(simulated && trip.incoming === simulatedTrain)
  return {
    delay: a.delay + (affected ? 180 : 0),
    age: affected ? 22 : a.age,
    crowd: 'Normal',
    trend: affected ? 12 : 0,
    secondDelay: 0,
    changed: false,
    cancelled: false,
    backupIssue: false,
  }
}
export function validConditions(v) {
  return (
    v &&
    ['delay', 'age', 'trend', 'secondDelay'].every(
      (k) =>
        Number.isInteger(v[k]) &&
        v[k] >= 0 &&
        v[k] <= { delay: 360, age: 240, trend: 30, secondDelay: 120 }[k],
    ) &&
    ['Light', 'Normal', 'Heavy'].includes(v.crowd) &&
    ['changed', 'cancelled', 'backupIssue'].every((k) => typeof v[k] === 'boolean')
  )
}
export function checkConnection(input, values) {
  const trip = journey(input)
  const { delay, age, crowd, trend, secondDelay, changed, cancelled, backupIssue } = values
  const arrival = trip.due + delay
  // Scenario envelope, not a calibrated confidence interval. Age is never reset on re-render.
  const uncertainty = Math.ceil(age / 3) + Math.ceil(Math.max(0, age - 15) / 3) + Math.ceil(trend / 2)
  const latest = arrival + uncertainty
  const service = segment(findOut(trip.final), trip.to)
  const scheduled = service.dep + (trip.nextDay ? 1440 : 0)
  const departure = scheduled + secondDelay
  if (changed) {
    const layout = layouts[trip.from]
    trip.departurePlatform =
      trip.departurePlatform === layout.alternate ? layout.islands.at(-1)[0] : layout.alternate
  }
  function evaluate(dep, pf, off = false) {
    const route = walking(trip.from, trip.platform, pf, crowd, trip.profile)
    const wait = dep - arrival,
      nominal = wait - route.walk,
      extra = route.spread + uncertainty,
      spare = nominal - extra
    const status = off
      ? 'Cancelled'
      : nominal < 0
        ? 'High risk'
        : age >= 30 || spare < 0
          ? 'Uncertain'
          : spare < 10
            ? 'Tight'
            : 'Safe'
    // Keep cautious forecasts visible. Interrupt when the expected margin falls to
    // three minutes, or immediately on cancellation. This is a demo decision rule.
    const pressure = Math.ceil(age / 2) + Math.ceil(trend / 2)
    const warn = off || nominal - pressure <= 3
    return {
      ...route,
      wait,
      nominal,
      spare,
      extra,
      status,
      pressure,
      warn,
      feasible: !off && spare >= 0,
    }
  }
  const booked = evaluate(departure, trip.departurePlatform, cancelled)
  const options = planned
    .filter(
      (t) =>
        t.from === trip.from &&
        t.calls.some((stop) => stop.code === trip.to) &&
        t.id !== trip.final &&
        runs(t, trip.date, trip.nextDay),
    )
    .map((train) => {
      const t = segment(train, trip.to)
      const dep = t.dep + (trip.nextDay ? 1440 : 0)
      const issue = backupIssue && t.id === '22436'
      const measure = evaluate(dep, t.pf, issue)
      const reason = issue
        ? 'Cancelled'
        : !t.available
          ? 'Sold out'
          : measure.nominal < 0
            ? 'Too late'
            : !measure.feasible
              ? 'Too close'
              : ''
      return { ...t, dep, arr: dep + t.travel, ...measure, reason, feasible: !reason }
    })
    .filter(
      (t) => t.dep > (cancelled ? scheduled : departure) && t.dep > arrival && t.dep <= scheduled + 360,
    )
  const value = (t) => [t.arr, t.fare, t.walk, -t.spare][priorities.indexOf(trip.priority)]
  const tier = (t) => (!t.feasible ? 4 : (t.spare < 10 ? 2 : 0) + Number(t.special))
  options.sort((a, b) => tier(a) - tier(b) || value(a) - value(b) || a.arr - b.arr || b.spare - a.spare)
  const best = options.find((t) => t.feasible)
  const reason =
    best &&
    (best.spare < 10 ? 'Tight transfer. ' : '') +
      (best.special ? 'Special service. ' : '') +
      (options.filter((t) => t.feasible).length === 1
        ? 'Only option with enough time'
        : trip.priority + ' among comparable options')
  return {
    ...booked,
    destinationArrival: cancelled ? null : departure + service.travel,
    fare: service.fare,
    trip,
    arrival,
    latest,
    uncertainty,
    departure,
    scheduled,
    options,
    best,
    reason,
    age,
    delay,
  }
}

// Compare all scheduled connections, including earlier departures. Only the current
// booking inherits the reported change of platform, delay or cancellation.
export function compareServices(form, watch, values, disrupted = false) {
  if (!validDate(form.date) || !form.to) return []
  const first = findIn(form.incoming)
  const same = watch.trip.incoming === form.incoming && watch.trip.date === form.date
  const base = same ? values : conditionsFor(form, disrupted)
  return connections(first, form.date)
    .filter((t) => segment(t, form.to))
    .map((t) => {
      const current = same && watch.trip.final === t.id
      const state = current
        ? base
        : { ...base, changed: false, secondDelay: 0, cancelled: base.backupIssue && t.id === '22436' }
      const p = checkConnection({ ...form, final: t.id }, state)
      const reason = state.cancelled
        ? 'Cancelled'
        : !t.available
          ? 'Sold out'
          : !p.feasible
            ? 'Too close'
            : ''
      return {
        id: t.id,
        name: t.name,
        dep: p.departure,
        arr: p.destinationArrival,
        fare: p.fare,
        terminus: p.trip.terminus,
        pf: p.trip.departurePlatform,
        status: p.status,
        reason,
        available: t.available && !state.cancelled,
      }
    })
    .sort(
      (a, b) =>
        Number(!!a.reason) - Number(!!b.reason) ||
        (a.arr ?? Infinity) - (b.arr ?? Infinity) ||
        a.dep - b.dep,
    )
}

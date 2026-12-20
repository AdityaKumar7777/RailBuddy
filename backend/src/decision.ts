import { journey, conditionsFor, checkConnection, validateTrip } from './engine/connection.js'
import { replay } from './engine/monitor.js'
import { between, leg, observation, route, Railway } from './provider'
import {
  fmt,
  midnight,
  min,
  plusDay,
  Problem,
  type Input,
  type Result,
  type Trip,
  type Choice,
  type Live,
} from './types'

export function demo(
  input: Extract<Input, { mode: 'demo' }>,
  step: number,
  elapsed: number,
  incident: boolean,
): Result {
  const issue = validateTrip(input)
  if (issue) throw new Problem(422, issue)
  const t = journey(input),
    v = conditionsFor(t, incident)
  if (input.replay && !(incident && input.incoming === '12002')) Object.assign(v, replay[step][2])
  v.age = Number(v.age) + Math.max(0, Math.floor(elapsed / min))
  const p = checkConnection(t, v)
  const base = midnight(t.date)
  return {
    source: 'SIMULATED',
    step,
    status: p.status,
    warn: p.warn,
    from: String(t.from),
    to: t.to,
    walk: p.walk,
    margin: p.spare,
    arrival: base + p.arrival * min,
    late: base + p.latest * min,
    departure: v.cancelled ? null : base + p.departure * min,
    destinationArrival: p.destinationArrival == null ? null : base + p.destinationArrival * min,
    platform: String(p.trip.departurePlatform),
    age: Number(p.age),
    reason:
      (input.replay ? String(replay[step][1]) + ' · ' : '') +
      p.via +
      ' · ' +
      p.extra +
      ' min safety allowance',
    options: p.options
      .filter((o) => o.feasible)
      .map((o) => ({
        id: o.id,
        name: o.name,
        dep: base + o.dep * min,
        arr: base + o.arr * min,
        pf: String(o.pf),
        spare: o.spare,
        fare: o.fare,
        seat: 'Demo',
        verified: false,
      })),
  }
}

async function running(
  api: Railway,
  train: string,
  run: string,
  stop: string,
  kind: 'arrival' | 'departure',
  now: number,
) {
  const data = await api.get('status', { train, date: run }).catch(() => null)
  return observation(data ?? {}, stop, kind, now)
}
function ageAt(time: number | null, now: number) {
  return time === null ? Infinity : Math.max(0, Math.floor((now - time) / min))
}
// For an external run use the passenger's allowance, never a simulated layout.
function walkEstimate(i: Live) {
  return i.walkMinutes
}
async function alternatives(
  i: Live,
  api: Railway,
  arrival: number,
  after: number,
  now: number,
): Promise<Choice[]> {
  const raw = between(await api.get('between', i)).filter((t) => t.id !== i.final && t.id !== i.incoming)
  // Bound fan-out per journey. Never extrapolate train availability from a route match.
  const results = await Promise.allSettled(
    raw.slice(0, 3).map(async (t) => {
      const stops = route(await api.get('schedule', { train: t.id }))
      const offset = stops.find((s) => s.code === i.from)?.dep
      if (offset == null) return
      const d = new Date(after + 330 * min).toISOString().slice(0, 10)
      const run = plusDay(d, -Math.floor(offset / 1440))
      if (/^[01]{7}$/.test(t.runDays) && t.runDays[(new Date(run).getUTCDay() + 6) % 7] !== '1') return
      const l = leg(stops, i.from, i.to, run)
      if (l.dep <= after || l.dep > after + 360 * min) return
      const r = await running(api, t.id, run, i.from, 'departure', now)
      if (r.cancelled || r.delay === null || ageAt(r.observed, now) >= 15) return
      const fresh = ageAt(r.observed, now) < 15 && r.delay !== null
      const walk = walkEstimate(i)
      const spare = Math.floor((l.dep - arrival) / min) - walk - 3
      if (spare < 0) return
      return {
        id: t.id,
        name: t.name,
        dep: l.dep + (fresh ? r.delay! : 0) * min,
        arr: l.arr + (fresh ? r.delay! : 0) * min,
        pf: fresh ? r.pf : 'Unknown',
        spare,
        fare: null,
        seat: 'Unconfirmed',
        verified: fresh,
      }
    }),
  )
  const options: Choice[] = []
  for (const r of results) if (r.status === 'fulfilled' && r.value) options.push(r.value)
  return options.sort((a, b) => Number(b.verified) - Number(a.verified) || a.arr - b.arr)
}
export async function providerPlan(i: Live, api: Railway, now: number, old?: Result): Promise<Result> {
  const [s1, s2] = await Promise.all(
    [i.incoming, i.final].map((train) => api.get('schedule', { train }).then(route)),
  )
  const a = leg(s1, i.origin, i.from, i.firstRun),
    b = leg(s2, i.from, i.to, i.secondRun)
  if (
    a.arr < midnight(i.date) ||
    a.arr >= midnight(i.date) + 1440 * min ||
    b.dep <= a.arr ||
    b.dep - a.arr > 1440 * min
  )
    throw new Problem(422, 'Recheck transfer date, both origin dates and station order.')
  const [r, s] = await Promise.all([
    running(api, i.incoming, i.firstRun, i.from, 'arrival', now),
    running(api, i.final, i.secondRun, i.from, 'departure', now),
  ])
  if (old?.secondObservedAt && s.observed !== null && s.observed < old.secondObservedAt) {
    s.observed = null
    s.delay = null
    s.pf = 'Unknown'
  }
  const prev = old?.observedAt
  if (prev && r.observed !== null && r.observed < prev) {
    r.observed = prev
    r.delay = old?.delay ?? null
    r.pf = 'Unknown'
  }
  const age = ageAt(r.observed, now),
    secondAge = ageAt(s.observed, now)
  const known = r.delay !== null && r.observed !== null
  const walk = walkEstimate(i)
  const growth = known && prev && r.observed! > prev ? Math.max(0, r.delay! - (old?.delay ?? 0)) : 0
  const extra = Math.ceil(age / 3) + Math.ceil(Math.max(age - 15, 0) / 3) + Math.ceil(growth / 2)
  const arrival = known ? a.arr + r.delay! * min : null
  const late = arrival !== null ? arrival + extra * min : null
  const cancelled = r.cancelled || s.cancelled
  const dep = s.delay !== null && secondAge < 15 ? b.dep + s.delay * min : b.dep
  const nominal = arrival !== null ? Math.floor((dep - arrival) / min) - walk : null
  // Do not depend on a connecting train remaining late.
  const margin = late !== null ? Math.floor((b.dep - late) / min) - walk - 3 : null
  const unknown =
    !known ||
    age >= 30 ||
    s.delay === null ||
    secondAge >= 15 ||
    r.pf === 'Unknown' ||
    s.pf === 'Unknown'
  const status = cancelled
    ? 'Cancelled'
    : now >= dep
      ? 'Check departure'
      : nominal !== null && nominal < 0
        ? 'High risk'
        : unknown || margin === null || margin < 0
          ? 'Uncertain'
          : margin < 10
            ? 'Tight'
            : 'Safe'
  const warn =
    cancelled ||
    now >= dep ||
    status === 'High risk' ||
    (margin !== null && margin < 4) ||
    (unknown && b.dep - now <= 60 * min)
  const options =
    late === null || age >= 30 || r.cancelled
      ? []
      : await alternatives(
          i,
          api,
          Math.max(now, late),
          Math.max(now, s.cancelled ? b.dep : dep),
          now,
        ).catch(() => [])
  return {
    status,
    source: 'PROVIDER',
    from: i.from,
    to: i.to,
    warn,
    arrival,
    late,
    departure: s.cancelled ? null : dep,
    incomingName: s1[0].trainName,
    connectingName: s2[0].trainName,
    scheduled: b.dep,
    scheduledArrival: a.arr,
    scheduledDestination: b.arr,
    destinationArrival: cancelled || s.delay === null || secondAge >= 15 ? null : b.arr + s.delay * min,
    age: Number.isFinite(age) ? age : null,
    platform: secondAge < 15 ? s.pf : 'Unknown',
    walk,
    margin,
    options,
    reason: cancelled
      ? r.cancelled
        ? 'Incoming train cancelled'
        : 'Connection cancelled'
      : now >= dep
        ? 'The estimated departure time has passed. Check the station board before switching.'
        : unknown
          ? 'Limited reports or platform data. Verify at the station.'
          : 'Estimated transfer. Confirm the departure board.',
    secondObservedAt: s.observed ?? old?.secondObservedAt,
    observedAt: r.observed ?? old?.observedAt,
    delay: r.delay ?? undefined,
  }
}
export function stale(old: Result, now: number): Result {
  const age = ageAt(old.observedAt ?? null, now)
  return {
    ...old,
    source: 'CACHED',
    age: Number.isFinite(age) ? age : null,
    status: old.status === 'Cancelled' ? 'Cancelled' : 'Uncertain',
    warn: old.warn || (old.scheduled ?? now) - now < 60 * min,
    reason: 'Provider unavailable. Last report retained for reference. Verify at station.',
    late: null,
    margin: null,
    options: [],
    platform: 'Unknown',
    destinationArrival: null,
  }
}
export function decide(j: Trip, prev: Trip | undefined, now: number) {
  const p = j.result,
    prior = prev?.result,
    first = p.options[0]
  const lost = !!j.pick && !p.options.some((t) => t.id === j.pick)
  if (lost) delete j.pick
  const platform = prior && prior.platform !== p.platform && p.platform !== 'Unknown'
  const moved = prior?.departure && p.departure && Math.abs(p.departure - prior.departure) >= 5 * min
  const replace = prior && p.warn && prior.options[0]?.id !== first?.id
  const recovery = prior?.warn && !p.warn
  const change = p.warn && (!prior?.warn || prior.status !== p.status)
  delete j.latest
  if (!j.input.notify) return
  if (recovery && !platform && !moved && !lost && p.step === undefined) {
    j.pending = prev?.pending ?? now
    if (now - j.pending < 60 * 1000) return
  }
  if (!p.warn && prev?.pending && now - prev.pending < 60000 && !platform && !moved && !lost) return
  const recovered = recovery || (!p.warn && !!prev?.pending)
  delete j.pending
  if (!change && !platform && !lost && !moved && !replace && !recovered) return
  const msg = lost
    ? 'Backup unavailable'
    : platform
      ? 'Platform changed'
      : moved
        ? 'Departure changed'
        : replace
          ? 'Backup changed'
          : recovered
            ? 'Risk eased'
            : p.status
  const suggestion =
    first && (p.warn || lost)
      ? ' Check ' +
        first.id +
        ' at ' +
        fmt(first.dep) +
        ' IST for ' +
        p.to +
        '. Verify seat and service.'
      : ''
  const text =
    '[' +
    p.source +
    '] ' +
    msg +
    ' · ' +
    (j.input.mode === 'provider' ? [j.input.incoming, p.incomingName].filter(Boolean).join(' ') + ' → ' : '') +
    [j.input.final, p.connectingName].filter(Boolean).join(' ') +
    ' at ' +
    p.from +
    ' to ' +
    p.to +
    ' · PF ' +
    p.platform +
    '. ' +
    p.reason +
    suggestion
  if (
    !platform &&
    !lost &&
    !moved &&
    !replace &&
    prior?.warn &&
    j.alerts.some((e) => e.text === text && now - e.at < 120000)
  )
    return
  j.latest = { id: j.id + '-' + j.version, text, at: now }
  j.alerts = [j.latest, ...j.alerts].slice(0, 20)
}

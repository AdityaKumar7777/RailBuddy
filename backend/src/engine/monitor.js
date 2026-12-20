import {
  journey,
  checkConnection,
  conditionsFor,
  clock,
  validConditions,
  validateTrip,
  example,
} from './connection.js'

export const replay = [
  [0, 'Fresh report', { delay: 15, age: 2 }],
  [7, 'Signal lost', { delay: 15, age: 42 }],
  [14, 'Delay confirmed', { delay: 45, age: 1, trend: 10 }],
  [21, 'Backup cancelled', { delay: 45, age: 2, trend: 10, backupIssue: true }],
  [28, 'Departure moved', { delay: 45, age: 2, secondDelay: 45, changed: true, backupIssue: true }],
]
export function createWatch(trip = example(), now = Date.now(), enabled = false) {
  return { trip: journey(trip), values: conditionsFor(trip), at: now, enabled, replayAt: 0, pick: null }
}
export function validWatch(w, now) {
  return (
    w &&
    !validateTrip(w.trip) &&
    validConditions(w.values) &&
    typeof w.enabled === 'boolean' &&
    [w.at, w.replayAt].every((n) => Number.isSafeInteger(n) && n >= 0 && n <= now + 60000) &&
    (!w.replayAt || w.replayAt === w.at) &&
    (w.pick === null || /^\d{5}$/.test(w.pick))
  )
}
export function snapshot(w, now, disruption = 0) {
  const seconds = Math.max(0, Math.floor((now - w.replayAt) / 1000))
  const frame = w.replayAt ? replay.findLast(([start]) => seconds >= start) : null
  const affected = disruption && w.trip.incoming === '12002'
  const values = affected
    ? conditionsFor(w.trip, true)
    : frame
      ? { ...conditionsFor(w.trip), ...frame[2] }
      : { ...w.values }
  const stamp = affected ? disruption : w.at + (frame ? frame[0] * 1000 : 0)
  values.age += Math.max(0, Math.floor((now - stamp) / 60000))
  const plan = checkConnection(w.trip, values)
  const selected = plan.options.find((t) => t.id === w.pick && t.feasible)
  return { values, plan, selected, frame: affected ? null : frame, seconds, affected: Boolean(affected) }
}
const rank = { Safe: 0, Tight: 1, Uncertain: 2, 'High risk': 3, Cancelled: 4 }
export function advance(w, state, now, disruption = 0) {
  const { plan, selected } = snapshot(w, now, disruption)
  const { trip, best, status } = plan
  const journeyId = [trip.incoming, trip.final, trip.to, trip.date].join('-')
  const cur = {
    id: journeyId,
    status,
    warn: plan.warn,
    pf: trip.departurePlatform,
    best: best?.id || '',
    lost: w.pick && !selected ? w.pick : '',
    dep: plan.departure,
  }
  const prev = state?.last?.id === journeyId ? state.last : null
  const base = { last: cur, events: state?.events || [], pending: 0 }
  if (!w.enabled) return { events: [], last: null }
  const pfChanged = prev && prev.pf !== cur.pf
  const lost = cur.lost && cur.lost !== prev?.lost
  const reroute = prev && plan.warn && prev.best !== cur.best
  const moved = prev && Math.abs(prev.dep - cur.dep) >= 5
  const change = plan.warn ? !prev?.warn || prev.status !== status : Boolean(prev?.warn)
  if (!change && !pfChanged && !lost && !reroute && !moved) return base
  // Escalations and actionable changes are immediate. Require stable recovery.
  if (
    prev &&
    (!plan.warn || rank[status] < rank[prev.status]) &&
    !pfChanged &&
    !lost &&
    !moved &&
    !reroute
  ) {
    const pending = state.pending || now
    if (now - pending < 8000) return { ...state, pending }
  }
  const key = [journeyId, status, plan.warn, cur.pf, cur.best, cur.lost, cur.dep].join('/')
  const duplicate = base.events.some((e) => e.key === key && now - e.at < 45000)
  if (
    duplicate &&
    prev &&
    rank[status] <= rank[prev.status] &&
    !lost &&
    !pfChanged &&
    !reroute &&
    !moved
  )
    return base
  const reason = lost
    ? 'Saved train unavailable'
    : pfChanged
      ? 'Platform changed'
      : moved
        ? 'Departure updated'
        : reroute
          ? 'Backup updated'
          : status === 'Safe'
            ? 'Connection recovered'
            : !plan.warn
              ? 'Risk eased'
              : status
  const booked =
    status === 'Cancelled'
      ? 'Train ' + trip.final + ' cancelled.'
      : trip.final + ' · ' + clock(plan.departure) + ' · PF ' + cur.pf + '.'
  const backup =
    plan.warn || lost
      ? best
        ? ' Try ' + best.name + ' at ' + clock(best.dep) + ' · PF ' + best.pf + '.'
        : ' Check with station staff.'
      : status === 'Safe'
        ? ' Stay with your booked train.'
        : ' Verify station times.'
  const event = { key, at: now, reason, status, text: trip.to + ' · ' + booked + backup }
  return { ...base, events: [event, ...base.events].slice(0, 15) }
}

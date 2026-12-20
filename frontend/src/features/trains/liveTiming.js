export function readTimes(report, trip, now) {
  if (!report || !report.observed || now - report.observed >= 900000 || report.observed > now + 60000) return {}
  const base = Date.parse(trip.date + 'T00:00:00+05:30')
  const index = report.stops.findIndex(s => s.code === trip.from)
  if (index < 0) return {cancelled: report.status === 'CANCELLED'}
  const stop = report.stops[index]
  const end = report.stops.slice(index+1).find(s => s.code === trip.to)
  const time = (s, key) => {
    if (!['reported','predicted','estimated'].includes(s?.basis) || !Number.isFinite(Date.parse(s[key]))) return null
    return Math.round((Date.parse(s[key])-base)/60000)
  }
  return {
    cancelled: report.status === 'CANCELLED' || stop.basis === 'cancelled',
    endCancelled: end?.basis === 'cancelled',
    departed: stop.departed, eta: time(stop,'eta'), dep: time(stop,'etd'),
    arr: time(end,'eta'), observed: report.observed
  }
}

export function connection(t, arrival, ready, elapsed, live, excluded) {
  const scheduledDep = arrival + t.gap
  const scheduledArr = t.arr == null ? null : scheduledDep + (t.arr - t.dep + 1440) % 1440
  const dep = live.dep ?? null
  const arr = live.arr ?? null
  const past = !!live.departed || (dep != null && dep <= elapsed)
  return {...t, scheduledDep, scheduledArr, dep, arr, past, live,
    gap: dep == null || ready.time == null ? null : dep - ready.time,
    spare: dep == null || ready.time == null ? null : Math.floor(dep - Math.max(elapsed,ready.time) - ready.allowance),
    excluded: !!(excluded || live.cancelled || live.endCancelled || (arr != null && dep != null && arr < dep))}
}

export function compareStay(t, stay, inbound) {
  if (t.excluded || t.past || t.spare < 0) return 'Transfer unavailable at these times'
  if (stay == null) return 'Current train does not serve this destination after the transfer stop'
  if (inbound.eta == null || inbound.arr == null || inbound.endCancelled || t.live.dep == null || t.live.arr == null)
    return 'Live comparison incomplete · check station updates before changing'
  const saved = inbound.arr - t.arr
  return saved > 0 ? 'Switching saves an estimated ' + saved + ' min' :
    saved < 0 ? 'Staying saves an estimated ' + -saved + ' min' : 'Same estimated arrival'
}

// Display only. Never mix old estimates into the connection margin or ranking.
export function olderTimes(report, trip, now) {
  if (!Number.isFinite(report?.observed) || !report.observed || now-report.observed < 900000) return null
  const times = readTimes(report,trip,report.observed)
  if (times.cancelled || times.endCancelled || (times.dep == null && times.arr == null)) return null
  return {dep:times.dep, arr:times.arr, age:Math.floor((now-report.observed)/60000)}
}

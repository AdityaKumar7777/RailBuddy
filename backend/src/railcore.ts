import { Problem } from './types'

type Item = Record<string, any>
export function corePath(kind: string, q: Item) {
  switch (kind) {
    case 'schedule': return 'trains/' + q.train + '/schedule'
    case 'status': return 'trains/' + q.train + '/live?date=' + q.date
    case 'stations': return 'stations/search?q=' + encodeURIComponent(q.search)
    case 'between': {
      const date = q.date || new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10)
      return 'routes/trains?' + new URLSearchParams({ from: q.from, to: q.to, date, trains: 'all' })
    }
    default: throw new Problem(400, 'This lookup is unavailable with RailCore.')
  }
}

// Keep the shared journey logic independent of provider-specific response fields.
export function coreData(kind: string, q: Item, response: Item) {
  const d = response.data
  if (!response.success || !d) throw new Problem(502, 'RailCore returned no usable data.')
  if (kind === 'stations') return { stations: d.results }
  if (kind === 'between') {
    const trains = d.trains.filter((t: Item) =>
      t.from_station_code === q.from && t.to_station_code === q.to)
    return { trains: trains.map((t: Item) => ({
      trainNo: t.train_number, trainName: t.extended_train_name || t.train_name,
      departureTime: t.departure_time, arrivalTime: t.arrival_time,
      journeyDate: d.journey_date,
    })) }
  }
  if (d.train_number && String(d.train_number) !== q.train) throw new Error('Train mismatch')
  if (kind === 'schedule') {
    return { trainNo: q.train, trainName: d.extended_train_name || d.train_name || d.train?.name, route: d.stops.filter((s: Item) =>
      s.is_stop !== false && s.stop_type !== 'PASSING') }
  }
  return {
    trainNo: q.train,
    // Only the schedule viewer reads this metadata. Reuse the existing live response.
    scheduleReport: {
      trainName: String(d.train_name || '').slice(0,100),
      date: d.journey_date, status: d.status, current: d.current_station_code,
      station: d.current_station_name, next: d.next_station_code,
      previous: d.previous_station_code, description: d.status_text,
      lat: d.latitude, lon: d.longitude,
      stops: d.stations.filter((s: Item) => s.stop_type !== 'PASSING').map((s: Item) => ({
        code: s.station_code, basis: s.timing_basis, eta: s.eta, etd: s.etd,
        delay: s.delay_arrival_minutes, departed: Boolean(s.actual_departure),
      })),
    },
    observedAt: d.last_reported_at || d.freshness?.last_reported_at,
    cancelled: d.is_cancelled === true || d.status === 'CANCELLED',
    stations: d.stations.map((s: Item) => ({
      stationCode: s.station_code,
      platform: s.platform_number,
      cancelled: s.timing_basis === 'cancelled',
      arrivalDelay: s.timing_basis === 'scheduled' ? null : s.delay_arrival_minutes,
      departureDelay: s.timing_basis === 'scheduled' ? null : s.delay_departure_minutes,
    })),
  }
}

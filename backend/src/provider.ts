import { createHash } from 'node:crypto'
import { coreData, corePath } from './railcore'
import { Problem, number, code, date, min, midnight, plusDay, type Store } from './types'
import { z } from 'zod'
type Obj = Record<string, any>
export function field(obj: Obj | undefined, ...names: string[]) {
  if (!obj || typeof obj !== 'object') return undefined
  for (const name of names) {
    const k = Object.keys(obj).find((k) => k.toLowerCase().replace(/[_ -]/g, '') === name.toLowerCase())
    if (k !== undefined) return obj[k]
  }
}
function rows(data: Obj, ...keys: string[]): Obj[] {
  const body = field(data, 'data') ?? data
  const r = Array.isArray(body) ? body : field(body, ...keys)
  if (!Array.isArray(r))
    throw new Problem(502, 'Unexpected provider response. Check the provider contract.')
  return r
}
export const idOf = (t: Obj) => String(field(t, 'trainNo', 'trainNumber', 'number') ?? '')
const station = (t: Obj) => String(field(t, 'stationCode', 'code', 'station') ?? '').toUpperCase()
function minutes(v: unknown) {
  const match = String(v).match(/^([01]?\d|2[0-3]):([0-5]\d)(?::\d\d)?$/)
  return match ? Number(match[1]) * 60 + Number(match[2]) : null
}
export function route(data: Obj) {
  let day = 0,
    last = -1
  const stops = rows(data, 'route', 'trainRoute', 'stations', 'schedule').map((t) => {
    const arr = minutes(field(t, 'arrivalTime', 'scheduleArrival', 'scheduledArrival', 'arrival'))
    const dep = minutes(
      field(t, 'departureTime', 'scheduleDeparture', 'scheduledDeparture', 'departure'),
    )
    const explicit = Number(field(t, 'day', 'dayNumber', 'dayCount'))
    function stamp(v: number | null) {
      if (v === null) return null
      if (Number.isInteger(explicit) && explicit >= 1 && explicit <= 10)
        day = Math.max(day, explicit - 1)
      if (v + 1440 * day < last) day++
      last = v + 1440 * day
      return last
    }
    return { code: station(t), name: String(field(t, 'stationName') || station(t)).slice(0, 90), arr: stamp(arr), dep: stamp(dep) }
  })
  if (stops.length < 2 || stops.some((s) => !code.safeParse(s.code).success))
    throw new Problem(502, 'No usable stop sequence from provider.')
  const name = field(data, 'trainName', 'name')
  const trainName = typeof name === 'string' ? name.trim().slice(0, 90) : ''
  return stops.map((stop, i) => ({ ...stop, trainName: i === 0 && trainName ? trainName : undefined }))
}
export function leg(stops: ReturnType<typeof route>, from: string, to: string, run: string) {
  const i = stops.findIndex((s) => s.code === from)
  const a = stops[i],
    b = stops.slice(i + 1).find((s) => s.code === to)
  if (!a || !b || a.dep === null || b.arr === null || b.arr <= a.dep)
    throw new Problem(422, 'Station order or train timing is invalid.')
  return {
    dep: midnight(run) + a.dep * min,
    arr: midnight(run) + b.arr * min,
    terminus: stops.at(-1)!.code,
  }
}
export function between(data: Obj) {
  return rows(data, 'trains', 'trainList', 'trainBetweenStations').flatMap((t) => {
    const id = idOf(t)
    if (!number.safeParse(id).success) return []
    return [
      {
        id,
        name: String(field(t, 'trainName', 'name') || id).slice(0, 85),
        dep: minutes(field(t, 'departureTime')),
        journeyDate: t.journeyDate,
        arr: minutes(field(t, 'arrivalTime')),
        runDays: String(field(t, 'trainRunsOn', 'runningDays', 'days', 'runDays') || ''),
      },
    ]
  })
}
export function timestamp(raw: unknown) {
  const n = String(raw).trim()
  if (/^\d{10}(\d{3})?$/.test(n)) return Number(n) * (n.length === 10 ? 1000 : 1)
  if (!/^\d{4}-\d\d-\d\d[T ]\d\d:\d\d/.test(n)) return NaN
  return Date.parse(n.replace(' ', 'T') + (/(Z|[+-]\d\d:?\d\d)$/i.test(n) ? '' : '+05:30'))
}
export function observation(data: Obj, stop: string, kind: 'arrival' | 'departure', now: number) {
  const b = field(data, 'data') ?? data
  const cancelled = (v: Obj) =>
    field(v, 'cancelled', 'isCancelled') === true ||
    /^cancelled$/i.test(String(field(v, 'status', 'trainStatus')))
  const arr = field(b, 'trainRoute', 'route', 'stations', 'trainStations') ?? []
  const item = Array.isArray(arr) ? arr.find((v) => station(v) === stop) : undefined
  const observed = timestamp(
    field(item, 'observedAt', 'lastUpdated', 'lastUpdateTime') ??
      field(b, 'observedAt', 'lastUpdated', 'lastUpdateTime', 'updatedAt'),
  )
  const rawDelay = field(item, kind + 'Delay', kind + 'DelayMinutes', 'delayInMinutes', 'delay',
    kind === 'arrival' ? 'delayInArrival' : 'delayInDeparture')
  const delay = /^on time$/i.test(String(rawDelay)) ? 0 : rawDelay
  const valid = Number.isFinite(observed) && observed <= now + min && observed > now - 7 * 86400000
  const platform = String(field(item, 'platform', 'platformNo', 'platformNumber') ?? '')
  return {
    observed: valid ? observed : null,
    delay: valid && /^\d{1,4}$/.test(String(delay)) ? Number(delay) : null,
    pf: valid && /^[1-9]\d?[A-Z]?$/.test(platform) ? platform : 'Unknown',
    cancelled: cancelled(b) || cancelled(item),
  }
}
const query = z.object({
  search: z.string().trim().min(2).max(50).regex(/^[a-zA-Z][a-zA-Z .-]+$/).toUpperCase().optional(),
  train: number.optional(),
  from: code.optional(),
  to: code.optional(),
  date: date.optional(),
  class: z
    .string()
    .regex(/^[A-Z0-9]{1,3}$/)
    .default('3A'),
})
export function endpoint(kind: string, input: unknown) {
  const q = query.parse(input)
  const train = 'TrainNumber/' + q.train,
    pair = 'From/' + q.from + '/To/' + q.to,
    d = 'Date/' + q.date?.replaceAll('-', '')
  const paths: Record<string, [string, string, number]> = {
    stations: ['StationCodeOrName', 'SearchText/' + encodeURIComponent(String(q.search)), 86400],
    schedule: ['TrainSchedule', train, 86400],
    status: ['LiveTrainStatus', train + '/' + d, 60],
    between: ['TrainBetweenStation', pair, 86400],
    fare: ['TrainFare', train + '/' + pair + '/Quota/GN', 1800],
    seats: ['SeatAvailability', train + '/' + pair + '/' + d + '/Quota/GN/Class/' + q.class, 120],
    cancelled: ['CancelledTrains', d, 300],
    station: ['LiveStation', 'StationCode/' + q.from + '/Hours/4', 120],
  }
  const path = Object.hasOwn(paths, kind) && paths[kind]
  if (!path || path[1].includes('undefined'))
    throw new Problem(400, 'Unknown operation or missing fields.')
  return path
}
class ProviderLimit extends Problem {}
export class Railway {
  constructor(
    public store: Store,
    public secret: () => Promise<string>,
    private http: typeof fetch = fetch,
  ) {}

  async get(kind: string, input: Obj) {
    const raw = (await this.secret()).trim()
    const keys = [...new Set(raw.split(/[,\n]/).map(k => k.trim()).filter(Boolean))]
    if (!keys.length) throw new Problem(503, 'Rail API key is missing.')
    if (keys.some(k => /[\s{}"\[\]]/.test(k) || k.startsWith('rg_')))
      throw new Problem(503, 'Configure RailCore or IndianRailAPI keys on the server.')
    for (const apiKey of keys) {
      try {
        return await this.request(kind, input, apiKey)
      } catch (error) {
        if (!(error instanceof ProviderLimit)) throw error
      }
    }
    throw new Problem(429, 'All configured railway providers are rate limited. Try again after reset.')
  }

  private async request(kind: string, input: Obj, apiKey: string) {
    const [op, suffix, seconds] = endpoint(kind, input)
    const limitKey = 'quota/' + createHash('sha256').update(apiKey).digest('hex')
    const core = apiKey.startsWith('rk_')
    const path = core ? corePath(kind, query.parse(input)) : ''
    const key = core ? 'railcore/' + path : op + '/' + suffix,
      now = Date.now()
    const cached = await this.store.get('CACHE', key)
    if (cached?.ttl > now / 1000) return cached.value
    if ((await this.store.get('CACHE', limitKey))?.ttl > now / 1000)
      throw new ProviderLimit(429, 'Railway request limit reached. Saved timetables remain available.')
    if (!(await this.store.claim('fetch:' + key + '/' + limitKey, 12)))
      throw new Problem(503, 'Another refresh is pending. Retry shortly.')
    try {
      const response = await this.http(
        core ? 'https://ir.railcore.tech/v1/' + path : 'https://api.indianrailapi.com/api/v2/' +
          op +
          '/apikey/' +
          encodeURIComponent(apiKey) +
          '/' +
          suffix,
        {
          redirect: 'error',
          signal: AbortSignal.timeout(['schedule', 'between', 'stations'].includes(kind) ? 12000 : kind === 'status' ? 7500 : 3800),
          headers: { Accept: 'application/json', ...(core ? { 'X-RailCore-Key': apiKey } : {}) },
        },
      )
      if (response.status === 429) {
        const retry = response.headers.get('retry-after')
        const time = Math.ceil(Date.now() / 1000)
        const until = retry && /^\d+$/.test(retry) ? time + Number(retry) : Date.parse(retry || '') / 1000
        const reset = Number(response.headers.get('x-railcore-ratelimit-day-reset'))
        const daily = response.headers.get('x-railcore-ratelimit-day-remaining') === '0'
        const ttl = daily && reset > time ? reset : until > time ? Math.ceil(until) : time + 900
        await this.store.cache(limitKey, true, ttl)
        throw new ProviderLimit(429, 'Railway request limit reached. Try again after the provider resets your quota.')
      }
      if (core && (response.status === 401 || response.status === 403))
        throw new Problem(response.status, 'Check your RailCore key and access permissions for this lookup.')
      if (core && response.status === 404) throw new Problem(404, 'RailCore could not find this service.')
      if (!response.ok) throw Error()
      const raw = await response.text()
      const parsed = JSON.parse(raw)
      const data = core ? coreData(kind, input, parsed) : parsed
      if (Buffer.byteLength(JSON.stringify(data)) > 335000) throw Error()
      const rc = field(data, 'responseCode')
      if (
        !data ||
        typeof data !== 'object' ||
        (rc != null && String(rc) !== '200') ||
        /^(error|failed|failure)$/i.test(field(data, 'status'))
      )
        throw Error()
      if (input.train && idOf(data) && idOf(data) !== input.train) throw Error()
      // Never store or return an echoed API key or signed request URL.
      if (raw.includes(apiKey) || raw.includes(encodeURIComponent(apiKey))) throw Error()
      await this.store.cache(key, data, Math.floor(now / 1000) + seconds)
      return data
    } catch (error) {
      if (error instanceof Problem) throw error
      if (core) throw new Problem(502, 'RailCore did not return a usable response. Retry in a moment.')
      throw new Problem(
        502,
        'Rail provider unavailable or response rejected. Check the key, quota and contract.',
      )
    }
  }
  async lookup(kind: string, input: Obj) {
    if (kind === 'schedule-live') {
      const train = number.parse(input.train)
      const run = date.parse(input.date)
      const live = await this.get('status', { train, date: run })
      const report = live.scheduleReport
      if (!report || report.date !== run || !Array.isArray(report.stops))
        throw new Problem(503, 'Live position unavailable for this departure.')
      return { ...report, observed: timestamp(live.observedAt) || null }
    }
    const data = await this.get(kind, input)
    if (kind === 'stations') {
      const term = String(query.parse(input).search)
      return rows(data, 'stations').flatMap(item => {
        const name = String(field(item, 'nameEn', 'stationName', 'name') || '').slice(0, 90)
        const id = station(item)
        if (!name || !code.safeParse(id).success) return []
        const rank = id === term ? 0 : name.toUpperCase().startsWith(term) ? 1 : 2
        return [{ code: id, name, rank }]
      }).sort((a, b) => a.rank - b.rank)
    }
    if (kind === 'schedule') return route(data)
    if (kind === 'between') return between(data)
    if (kind === 'status') return observation(data, code.parse(input.from), 'arrival', Date.now())
    if (kind === 'cancelled')
      return rows(data, 'trains', 'cancelledTrains', 'trainList').map(idOf).filter(Boolean)
    if (kind === 'station')
      return rows(data, 'trains', 'trainList', 'train').map((t) => ({
        id: idOf(t),
        name: field(t, 'trainName', 'name'),
      }))
    return (
      field(
        data,
        'data',
        kind === 'seats' ? 'availability' : 'fare',
        'fares',
        'trainFare',
        'availabilityStatus',
      ) ?? { status: 'Unknown' }
    )
  }
}

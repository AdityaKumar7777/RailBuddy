import { defaultTransferDate } from './defaultTransferDate'
import TrainSchedule from './TrainSchedule'
import { CalendarDays } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Search } from 'lucide-react'
import { Button, Field } from '../../components/shared'
import { backend } from '../../services/backend'
import TripResults from './TripResults'
import RouteSearch from './RouteSearch'

const day = (date, offset) => new Date(Date.parse(date) + offset * 86400000).toISOString().slice(0, 10)
const option = stop => ({ value: stop.code, label: stop.name + ' (' + stop.code + ')' })

function useLookup(path) {
  const [result, setResult] = useState({})
  useEffect(() => {
    if (!path) return
    let active = true
    const timer = setTimeout(async () => {
      try {
        const { data } = await backend(path)
        if (active) setResult({ path, data })
      } catch (error) {
        if (active) setResult({ path, error: error.message })
      }
    }, 400)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [path])
  return result.path === path ? result : { loading: !!path }
}

function Destination({ selected, select, origin, from }) {
  const [query, setQuery] = useState('')
  const term = query.trim()
  const search = useLookup(/^[a-zA-Z][a-zA-Z .-]{1,49}$/.test(term)
    ? '/rail/stations?search=' + encodeURIComponent(term) : '')
  const matches = (search.data || []).filter(s => s.code !== origin && s.code !== from).map(option)
  return (
    <RouteSearch label="Destination station" placeholder="Type station name or code"
      value={selected?.value} options={term ? matches : selected ? [selected] : []}
      onSearch={setQuery} onSelect={code => select(matches.find(m => m.value === code))}
      emptyText={search.loading ? 'Searching stations…' : search.error ||
        (term.length < 2 ? 'Type at least two letters.' : 'No matching destination. Try a station code.')} />
  )
}

function Connections({ trip, journey, arrival, busy, submit, watches, toggle, problem }) {
  const [pending, setPending] = useState('')
  const [error, setError] = useState('')
  const lookup = useLookup('/rail/between?' + new URLSearchParams({ from: trip.from, to: trip.to, date: trip.date }))
  const rows = (lookup.data || []).filter(t => t.id !== trip.incoming && t.dep != null )
    .map(t => ({ ...t, gap: t.journeyDate ? t.dep - arrival : (t.dep - arrival + 1440) % 1440 }))
    
    .sort((a, b) => a.gap - b.gap)

  async function monitor(t) {
    setPending(t.id)
    setError('')
    try {
      const { data } = await backend('/rail/schedule?train=' + t.id)
      const stop = data.find(s => s.code === trip.from)
      if (stop?.dep == null || stop.dep % 1440 !== t.dep)
        throw Error('Departure differs from the listed timetable. Check another train.')
      const secondRun = day(trip.date, Math.floor((arrival+t.gap)/1440) - Math.floor(stop.dep / 1440))
      if (/^[01]{7}$/.test(t.runDays) && t.runDays[(new Date(secondRun).getUTCDay() + 6) % 7] !== '1')
        throw Error('This train does not run on the selected date.')
      await submit({ ...trip, final: t.id, secondRun })
    } catch (e) {
      setError(e.message)
    } finally {
      setPending('')
    }
  }

  const matching = watches.filter(({ input }) => input.incoming === trip.incoming &&
    input.date === trip.date && input.from === trip.from && input.origin === trip.origin &&
    input.to === trip.to && input.walkMinutes === trip.walkMinutes)
  if (lookup.loading) return <p role="status">Finding connections…</p>
  return <TripResults journey={journey} trip={trip} arrival={arrival} watches={matching} rows={rows}
    monitor={monitor} toggle={toggle} busy={busy || !!pending} error={error || problem || lookup.error} />
}

export default function ProviderForm({ busy, submit, watches, toggle, problem }) {
  const [incoming, setIncoming] = useState('')
  const [scheduleReport,share] = useState(null)
  const [showSchedule, setShowSchedule] = useState(false)
  const [origin, setOrigin] = useState('')
  const [transfer, setTransfer] = useState('')
  const [destination, setDestination] = useState(null)
  const [chosenDate, setDate] = useState('')
  const [walk, setWalk] = useState('15')
  const [revision, refresh] = useState(0)
  const timetable = useLookup(incoming.length === 5 ? '/rail/schedule?train=' + incoming : '')
  const stops = timetable.data || []
  const start = origin || stops[0]?.code || ''
  const transfers = stops.slice(stops.findIndex(s => s.code === start) + 1).filter(s => s.arr != null)
  const stop = transfers.find(s => s.code === transfer) || transfers.at(-1)
  const from = stop?.code || ''
  const offset = Math.floor((stop?.arr || 0) / 1440)
  const date = chosenDate || defaultTransferDate(stops, offset)
  const placeholder = 'Station name or code'
  const emptyText = timetable.loading ? 'Loading stops…' : stops.length ? 'No matching stop on this train.' : 'Enter a five-digit train number first.'
  function updateRoute() {
    setDate('')
    setDestination(null)
  }
  const trip = stop && destination && date && Number.isInteger(+walk) && +walk >= 2 && +walk <= 120
    ? { mode: 'provider', incoming, origin: start, from, to: destination.value,
        date, firstRun: day(date, -offset), walkMinutes: +walk }
    : null
  return (
    <>
      <form className="panel ct-form" onSubmit={e => { e.preventDefault(); refresh(n => n + 1) }}>
        <div className="fog-finder">
          <div className="fog-heading"><h2><Search size={19} /> Fog disruption route finder</h2>
            {incoming.length === 5 && <button type="button" className="rsOpen" onClick={() => setShowSchedule(true)}><CalendarDays size={17}/> Schedule</button>}
          </div>
          {showSchedule && <TrainSchedule train={incoming} stops={stops} run={day(date, -offset)} error={timetable.error} loading={timetable.loading} onRun={run=>setDate(day(run,offset))} onReport={share} close={() => setShowSchedule(false)}/>}
        <div className="fog-pair">
          <div>
            <Field label="Current train">
              <input inputMode="numeric" autoComplete="off" required pattern="[0-9]{5}"
                placeholder="Enter 5-digit train number" value={incoming}
                onChange={e => {
                  share(null)
                  setIncoming(e.target.value.trim())
                  setOrigin('')
                  setTransfer('')
                  updateRoute()
                }} />
            </Field>
            <small role="status">{timetable.loading ? 'Loading timetable…' : timetable.error ||
              (stops.length ? (stops[0].trainName ? incoming + " · " + stops[0].trainName + " · " : "") + stops[0].name + ' → ' + stops.at(-1).name :
                incoming && 'Enter exactly five digits.')}</small>
          </div>
          <RouteSearch label="Current station" placeholder={placeholder} emptyText={emptyText}
            options={stops.slice(0,-1).map(option)} value={start}
            onSelect={v => { setOrigin(v); setTransfer(''); updateRoute() }} />
          <RouteSearch label="Change station (transfer)" placeholder={placeholder} emptyText={emptyText}
            options={transfers.map(option)} value={from}
            onSelect={v => { setTransfer(v); updateRoute() }} />
          <Destination selected={destination} origin={start} from={from}
            select={v => { setDestination(v) }} />
          <Field label="Transfer date">
            <input type="date" required value={date} onChange={e => { setDate(e.target.value) }} />
          </Field>
          <div className="flex items-end flex-wrap gap-3">
            <Field label="Walking (min)">
              <input type="number" required min="2" max="120" value={walk}
                onChange={e => { setWalk(e.target.value) }} />
            </Field>
            <Button type="submit" className="fog-submit" disabled={busy || !stop || !destination}>
              <Search /> Find &amp; Compare Connections
            </Button>
          </div>
        </div>
        {stop && <small>Train {incoming} starts {day(date, -offset)} · Scheduled at {from} at {new Date(stop.arr * 60000).toISOString().slice(11, 16)} IST</small>}
        </div>
      </form>
      {trip && <Connections journey={{
        report: scheduleReport?.train===incoming && scheduleReport.data.date===trip.firstRun ? scheduleReport.data : null,
        stay: stops.slice(stops.indexOf(stop)+1).find(s=>s.code===trip.to)?.arr - offset*1440,
        start: stops.find(s => s.code === start)?.name || start,
        transfer: stop.name,
        destination: destination.label,
      }} key={JSON.stringify(trip) + revision} toggle={toggle} problem={problem} trip={trip} arrival={stop.arr % 1440}
        busy={busy} watches={watches} submit={submit} />}
    </>
  )
}

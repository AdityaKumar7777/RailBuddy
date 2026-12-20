import { useTrainReports } from './useTrainReports'
import { olderTimes, connection, readTimes, compareStay } from './liveTiming'
import { useState, useEffect } from 'react'
import { ArrowRight, BellRing, Clock3, SlidersHorizontal, TrainFront, TriangleAlert, RotateCcw } from 'lucide-react'
import { Button } from '../../components/shared'
import JourneyHistory from './JourneyHistory'
import './trip-results.css'

function clock(minutes) {
  if (minutes == null) return 'Unknown'
  const days = Math.floor(minutes / 1440)
  return new Date(minutes * 60000).toISOString().slice(11,16) + (days ? ' +' + days + 'd' : '')
}
const initial = { delay: 0, age: 0, growth: 0, second: 0, crowd: 0, moved: false, cancelled: false }
const sliders = [
  ['delay', 'First train delay', 240], ['age', 'Last update', 180],
  ['growth', 'Delay gained in 10 min', 30], ['second', 'Connecting train delay', 120],
]

function Cases({ test, change }) {
  const values = test || initial
  return <details className="panel rb-inbox">
    <summary><SlidersHorizontal size={18}/> Test different conditions <span>{test ? 'Simulation active' : 'Try a delay or cancellation'}</span></summary>
    <div className="rb-info">
      <div className="case-tools">
        <button type="button" onClick={() => change(initial)}>On time</button>
        <button type="button" onClick={() => change({...initial,delay:30})}>30 min late</button>
        <button type="button" onClick={() => change({...initial,age:45})}>Stale report</button>
        <button type="button" onClick={() => change({...initial,cancelled:true})}>Cancelled</button>
        <button type="button" onClick={() => change(null)}><RotateCcw size={15}/> Reset</button>
      </div>
      <div className="case-grid">
        {sliders.map(([key,label,max]) => <label key={key}>
          {label} <b>{values[key]} min{key === 'age' ? ' ago' : ''}</b>
          <input aria-label={label} type="range" min="0" max={max} value={values[key]}
            onChange={e => change({...values,[key]:Number(e.target.value)})} />
        </label>)}
        <label>Station crowd
          <select value={values.crowd} onChange={e => change({...values,crowd:Number(e.target.value)})}>
            <option value="0">Normal</option><option value="5">Busy (+5 min)</option><option value="10">Heavy (+10 min)</option>
          </select>
        </label>
        {['moved','cancelled'].map(key => <label key={key}>
          <input type="checkbox" checked={values[key]} onChange={e=>change({...values,[key]:e.target.checked})}/>
          {key === 'moved' ? ' Change platform (+5 min)' : ' Cancel connecting train'}
        </label>)}
      </div>
      <p>Tests use this journey’s timetable. Your monitored journey and notifications stay unchanged.</p>
    </div>
  </details>
}

function Line({label,children}) {
  return <div className="ct-row"><span>{label}</span><strong>{children}</strong></div>
}

export default function TripResults({ journey, trip, arrival, rows, watches, busy, monitor, toggle, error }) {
  const [originalId, pin] = useState('')
  const [chosen, choose] = useState('')
  const [test, change] = useState(null)
  const [order, sort] = useState('Departure')
  const [now, tick] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 30000)
    return () => clearInterval(timer)
  }, [])
  const base = Date.parse(trip.date + 'T00:00:00+05:30')
  const elapsed = (now - base) / 60000
  const services = [...rows]
  for (const watch of watches) {
    const p = watch.result
    if (!p.scheduled || services.some(t => t.id === watch.input.final)) continue
    const dep = (p.scheduled - base) / 60000
    services.push({ id: watch.input.final, name: 'Monitored train', dep: dep % 1440,
      gap: dep - arrival, arr: p.scheduledDestination ? ((p.scheduledDestination - base) / 60000) % 1440 : null })
  }
  const [preview,setPreview] = useState('')
  const incoming = useTrainReports(trip,test ? [] : [{id:trip.incoming}])[trip.incoming]
  const latest = (journey.report?.observed || 0) > (incoming?.data?.observed || 0) ? journey.report : incoming?.data
  const inbound = readTimes(test ? null : latest,trip,now)
  const older = latest?.observed && now-latest.observed>=900000 ? readTimes(latest,trip,latest.observed) : null
  const readyAt = Math.max(elapsed,inbound.eta ?? arrival) + trip.walkMinutes + 3
  const candidates = services.filter(t=>arrival+t.gap >= readyAt)
    .sort((a,b)=> (a.arr == null ? Infinity : a.gap+(a.arr-a.dep+1440)%1440) -
                  (b.arr == null ? Infinity : b.gap+(b.arr-b.dep+1440)%1440))
  const shortlist = [...candidates,...services.filter(t=>!candidates.includes(t)).reverse()].slice(0,2)
  const preferred = chosen || services.find(t=>watches.some(w=>w.input.final===t.id))?.id
  const ids = new Set([preferred,originalId,preview,...shortlist.map(t=>t.id)])
  const reports = useTrainReports(trip,(!incoming && !latest) || test || inbound.cancelled ? [] :
    services.filter(t=>ids.has(t.id)).map(t=>({id:t.id,dep:t.dep,offset:Math.floor((arrival+t.gap)/1440)})))
  const primary = services.find(t=>t.id===preferred) || candidates[0] || services.at(-1)
  function selectTrain(id) {
    if (!originalId) pin(train.id)
    choose(id)
    change(null)
  }
  const watch = watches.find(w => w.input.final === preferred)
  const p = watch?.result
  const age = inbound.observed ? Math.max(0,Math.floor((now-inbound.observed)/60000)) : p?.observedAt ? Math.max(0, Math.floor((now - p.observedAt)/60000)) : null
  const fresh = inbound.eta != null
  const delay = test?.delay ?? (fresh ? inbound.eta-arrival : 0)
  const walk = trip.walkMinutes + (test?.crowd || 0) + (test?.moved ? 5 : 0)
  const buffer = 3 + (test ? Math.ceil(test.age/3) + Math.ceil(test.growth/2) : 0)
  const ranked = services.map(t => {
    const report = watches.find(w => w.input.final === t.id)?.result
    const live = test ? {dep:arrival+t.gap,arr:t.arr==null?null:arrival+t.gap+(t.arr-t.dep+1440)%1440} : readTimes(reports[t.id]?.data,trip,now)
    if (!test) live.older = olderTimes(reports[t.id]?.data,trip,now)
    live.issue = reports[t.id]?.error || (reports[t.id]?.data?.observed && now-reports[t.id].data.observed>=900000 ? 'Older report' : reports[t.id] ? 'Live time unavailable' : ids.has(t.id) ? 'Checking…' : 'Select to check')
    return connection(t,arrival,{time:test || fresh ? arrival+delay : null,allowance:walk+buffer},elapsed,live,
      test ? test.cancelled && t.id===primary.id : inbound.cancelled || report?.status==='Cancelled')
  })
  const viable = ranked.filter(t=>!t.excluded && !t.past && t.spare!=null && t.spare>=0 && t.arr!=null)
    .sort((a,b)=> Number(b.live.arr!=null && b.live.dep!=null)-Number(a.live.arr!=null && a.live.dep!=null) || a.arr-b.arr)
  const train = ranked.find(t=>t.id===preferred) || (test ? ranked.find(t=>t.id===primary?.id) : null) || viable[0] || ranked.find(t=>t.id===primary?.id)
  const backup = viable.find(t=>t.id!==train?.id)
  const cancelled = train?.excluded
  const spare = train?.spare
  const status = !train ? 'Unavailable' : cancelled ? 'Cancelled' : train.past ? 'Check departure' :
    test ? (test.age >= 30 ? 'Uncertain' : spare < 0 ? 'High risk' : spare < 10 ? 'Tight' : 'Safe') :
    spare < 0 ? 'High risk' : inbound.eta != null && train.live.dep != null ? (spare < 10 ? 'Tight' : 'Possible') : 'Uncertain'
  const tone = ['Cancelled','High risk','Check departure'].includes(status) ? 'red' : status === 'Safe' ? 'green' : 'amber'
  const message = !train ? 'No connection to assess.' : cancelled ? 'Check another service before travelling.' :
    train.past ? 'Departure has passed. Check the station board.' :
    test && test.age >= 30 ? 'Report is too old to confirm this transfer.' :
    spare < 0 ? 'Allow more time to change trains. Review the later departures.' :
    test ? 'Includes walking, boarding and report allowances.' :
    spare == null ? 'Waiting for current arrival and connecting departure reports.' :
    'Based on recent train reports. Confirm departure at the station.'
  const id = train?.id
  const listed = [...ranked].sort((a,b) => order === 'Earliest arrival'
    ? (a.arr ?? Infinity)-(b.arr ?? Infinity) : order === 'Most transfer time' ? (b.spare ?? -Infinity)-(a.spare ?? -Infinity) : (a.dep ?? Infinity)-(b.dep ?? Infinity))
  const departure = train && (test ? train.dep + test.second : train.dep)

  return <div className="trip-results">
    {error && <p className="fog-notice" role="alert">{error.includes('limit reached') || error.includes('limit exceeded')
      ? 'Request limit reached. Saved schedules are available. Live updates may be delayed.' : error}</p>}
    {test && <div className="fog-notice">Test scenario · Simulated conditions
      <button className="ct-link" onClick={()=>change(null)}>Reset</button></div>}
    {!test && <section className="timing" aria-live="polite">
      <strong>{trip.incoming} at {trip.from} · {inbound.cancelled ? 'Cancelled' : inbound.eta != null ? 'ETA '+clock(inbound.eta) : older?.eta!=null ? 'Older ETA '+clock(older.eta)+' · awaiting update' : incoming ? incoming.error || 'Live arrival unavailable' : 'Checking live arrival…'}</strong>
      <small>Run {trip.firstRun} · Times in IST · Allow {walk+buffer} min to change{fresh && !inbound.cancelled && ' · Earliest departure '+clock(Math.ceil(readyAt))}</small>
      {Number.isFinite(journey.stay) && !inbound.cancelled && !inbound.endCancelled && <p>Stay on {trip.incoming} to {trip.to} · <strong>{inbound.arr != null ? 'ETA '+clock(inbound.arr) : 'ETA unavailable'}</strong></p>}
      {train && <strong>Via {train.id} · {compareStay(train,Number.isFinite(journey.stay)?journey.stay:null,inbound)}</strong>}
      <small>Only reports under 15 minutes old count toward comparisons. Older estimates show the report age. Refreshes every 5 minutes while visible. Select a train to check its live times.</small>
    </section>}
    {train && <TimingComparison preview={preview} setPreview={setPreview} inbound={inbound} key={train.id} journey={journey} trip={trip} arrival={arrival}
      eta={test || fresh ? arrival + delay : null} testing={!!test}
      original={ranked.find(t => t.id === originalId) || train} current={train}
      rows={ranked} backup={backup} onSelect={selectTrain}/>}
    <div className="ct-cards">
      <article className="panel ct-box">
        <h2><Clock3/> First train</h2>
        <div className="ct-title">{test || fresh ? delay ? delay + ' min late' : 'On time' : 'ETA unavailable'}</div>
        <p>{trip.incoming} · {trip.origin} → {trip.from}</p>
        <div className="ct-math">
          <Line label="Scheduled arrival">{clock(arrival)} IST</Line>
          <Line label="Estimated arrival">{test || fresh ? clock(arrival+delay) : 'Unknown'}</Line>
          <Line label="Last report">{test || age != null ? (test?.age ?? age) + ' min ago' : 'Unavailable'}</Line>
        </div>
      </article>
      <article className={'panel ct-box ct-verdict ct-' + tone}>
        <h2><BellRing/> Connection</h2>
        <div className="ct-title">{status}</div>
        <p>{train ? train.id + ' · ' + train.name : 'No connecting train'}</p>
        {train && <div className="ct-math">
          <Line label="ETD">{cancelled ? 'Check service' : test ? clock(departure) : shownTime(train,'dep')}</Line>
          {!test && p?.platform && <Line label="Platform">{p.platform}</Line>}
          <Line label="Walk + allowance">{walk} + {buffer} min</Line>
          <Line label={test ? 'Test margin' : fresh ? 'Margin' : 'Transfer margin'}>{cancelled || train.past || spare==null ? '—' : Math.abs(spare) + (spare < 0 ? ' min short' : ' min spare')}</Line>
        </div>}
        {train && !test && <Button disabled={busy} aria-pressed={!!watch?.input.notify}
          className="ct-alert" onClick={() => watch ? toggle(watch) : monitor(services.find(t=>t.id===train.id))}>
          {busy ? 'Updating…' : watch?.input.notify ? 'Mute alerts' : 'Enable alerts'}</Button>}
      </article>
      <article className="panel ct-box">
        <h2><TrainFront/> Backup option</h2>
        <div className="ct-title">{backup ? backup.id : 'No suitable backup'}</div>
        <p>{backup ? backup.name : 'Check later services with the station.'}</p>
        {backup && <>
          <div className="ct-math">
            <Line label={(backup.live.dep!=null?"ETD ":"Scheduled departure ")+trip.from}>{clock(backup.dep)}</Line>
            <Line label={(backup.live.arr!=null?"ETA ":"Scheduled arrival ")+trip.to}>{clock(backup.arr)}</Line>
            <Line label="Transfer margin">{backup.spare} min</Line>
          </div>
          <button className="ct-link" onClick={()=>{selectTrain(backup.id)}}>Select this connection</button>
        </>}
      </article>
    </div>
    <div className="fog-notice" role="status"><TriangleAlert size={18}/><b>{test ? 'Test · ' : ''}{status}</b> {message}</div>
    <details className="panel rb-inbox">
      <summary>Why this alert?</summary>
      <div className="rb-info">Allow {walk} minutes to walk and at least 3 minutes to board. This comparison uses recent station predictions when available. Backups prioritize checked departures and arrivals with enough transfer time. Alerts can use more conservative timetable margins. Verify service dates and seats.</div>
    </details>
    <JourneyHistory trip={trip} watches={watches} watch={watch} train={train} test={test}
      status={status} message={message} error={error} margin={spare} />
    <Cases test={test} change={change}/>
    <section className="fog-results">
      <h2>Available trains · {trip.from} → {trip.to} ({listed.length})</h2>
      <div className="case-tools">{['Departure','Earliest arrival','Most transfer time'].map(label =>
        <button key={label} aria-pressed={order===label} onClick={()=>sort(label)}>{label}</button>)}</div>
      <p className="fog-caption">Times in IST · {trip.date} · Confirm service dates and seat availability.</p>
      {!listed.length && <p>No departures available for this search.</p>}
      {listed.map(t => <article className="panel service-option" key={t.id}>
        <div><strong>{t.id} · {t.name}</strong>
          <small>{t.id === id ? 'Your connection' : t.id === backup?.id ? 'Best backup' : t.live.dep!=null ? 'Live departure' : t.live.issue}</small></div>
        <div><strong>ETD {shownTime(t,'dep')} → ETA {shownTime(t,'arr')}</strong><small>{t.gap==null?'Transfer time unavailable':t.gap<0?'Before arrival':t.gap+' min to change'}</small></div>
        <b className={t.spare < 0 || t.excluded ? 'short' : ''}>{t.excluded ? 'Check service' : t.past ? 'Departure passed' : t.spare==null ? '—' : Math.abs(t.spare) + (t.spare < 0 ? ' min short' : ' min spare')}</b>
        <Button variant="outline" disabled={busy || t.id===id} onClick={()=>{selectTrain(t.id);document.querySelector('.trip-results')?.scrollIntoView({block:'start'})}}>
          {t.id===id ? 'Selected' : 'Select train'}</Button>
      </article>)}
    </section>
  </div>
}

function timeDifference(minutes) {
  if (minutes === 0) return 'Same arrival time'
  const absolute = Math.abs(minutes)
  const hours = Math.floor(absolute / 60)
  const duration = [hours && hours + ' hr', absolute % 60 && absolute % 60 + ' min']
    .filter(Boolean).join(' ')
  return duration + (minutes < 0 ? ' earlier' : ' later')
}

function shownTime(row,field) {
  if (row.excluded) return 'Check service'
  if (row[field] != null) return clock(row[field])
  const older = row.live.older
  if (older?.[field] != null) return clock(older[field]) + ' (last report ' + older.age + ' min ago)'
  return row.live.issue === 'Older report' ? 'Time unavailable' : row.live.issue
}

function LiveTime({row,field}) {
  const departure = field==='dep'
  const scheduled = departure ? row.scheduledDep : row.scheduledArr
  const live = row.live[field] != null
  const diff = row[field]-scheduled
  if (!live || row.excluded) return <span>{departure?'ETD':'ETA'} · {shownTime(row,field)}</span>
  return <span>{departure?'ETD':'ETA'} <strong>{clock(row[field])}</strong>
    {live && scheduled!=null && <small>{diff===0?'On time':Math.abs(diff)+' min '+(diff>0?'late':'early')}</small>}
  </span>
}

function TimingComparison({ preview,setPreview,inbound,journey, trip, arrival, eta, testing, original, current, rows, backup, onSelect }) {

  const alternatives = rows.filter(t => t.id !== original.id)
  const changed = current.id !== original.id
  const other = alternatives.find(t => t.id === preview) ||
    (changed ? current : backup) || alternatives.find(t=>!t.past && t.spare!=null && t.spare>=0) || alternatives.find(t=>t.live.issue!=="Select to check") || alternatives.at(-1)
  const difference = other?.spare!=null && original.spare!=null && !other?.excluded && !other?.past && other?.spare >= 0 && !original.excluded && !original.past && original.spare >= 0 && original.arr != null && other?.arr != null
    ? timeDifference(other.arr - original.arr) : ''
  function apply(id) {
    setPreview('')
    onSelect(id)
  }
  return <section className="timing" aria-label="Compare connection times">
    <div className="timing-route">
      <div><strong>{journey.start} ({trip.origin})</strong><small>First train · {trip.incoming}</small></div>
      <ArrowRight/>
      <div><strong>{journey.transfer} ({trip.from})</strong>
        <small>{testing ? 'Test ETA ' : 'ETA '}{clock(eta)}</small>
      </div>
      <ArrowRight/>
      <div><strong>{journey.destination}</strong><small>ETA · {shownTime(current,'arr')}</small></div>
    </div>
    <div className="timing-grid">
      <b>First option</b>
      <strong>{original.id} · {original.name}</strong>
      <LiveTime row={original} field="dep"/>
      <LiveTime row={original} field="arr"/>
      {changed ? <button className="ct-link" onClick={() => apply(original.id)}>Restore original</button> : <b>Selected</b>}
    </div>
    {other ? <>
      <div className="timing-grid">
        <b>Compare</b>
        <select aria-label="Compare another train" value={other.id} onChange={e=>setPreview(e.target.value)}>
          {alternatives.map(t=><option key={t.id} value={t.id}>{t.id} · {t.name} · {shownTime(t,'dep')}</option>)}
        </select>
        <LiveTime row={other} field="dep"/>
        <LiveTime row={other} field="arr"/>
        {current.id === other.id ? <b>Selected</b> :
          <button className="ct-link" onClick={()=>apply(other.id)}>Select train</button>}
      </div>
      <div className="timing-note" role="status">
        <strong>{difference ? (testing ? 'Test · ' : 'Estimated · ') + other.id + ' reaches ' + trip.to + ' · ' + difference : 'Arrival difference unavailable'}</strong>
        <span>{other.dep==null || original.dep==null ? 'Departure difference unavailable' : other.dep === original.dep ? 'Same departure' : 'Leaves ' + timeDifference(other.dep - original.dep)}</span>
        <span>{other.excluded || other.past ? 'Check service' : other.spare==null ? 'Transfer margin unavailable' :
          Math.abs(other.spare) + (other.spare < 0 ? ' min short' : ' min spare') + (testing ? ' in test' : ' after transfer')}</span>
      </div>
      {!testing && <small>Via {other.id} · {compareStay(other,Number.isFinite(journey.stay)?journey.stay:null,inbound)}</small>}
    </> : <p>No second departure available for comparison.</p>}
    <small>Times in IST · +1d means the next day. Selecting a train changes the plan. Existing alerts stay on their original train.</small>
  </section>
}

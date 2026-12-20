import { collectDelays, delayText } from './stationDelay'
import { useEffect, useRef, useState, Fragment } from 'react'
import { createPortal } from 'react-dom'
import { ArrowLeft, CalendarDays, TrainFront, RefreshCw } from 'lucide-react'
import { backend } from '../../services/backend'
import './train-schedule.css'

const clock = m => m == null ? '—' : new Date(m * 60000).toISOString().slice(11,16)
const stamp = ms => new Date(ms).toLocaleString('en-IN', {timeZone:'Asia/Kolkata',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
const dayOf = s => Math.floor((s.arr ?? s.dep ?? 0)/1440)

export default function TrainSchedule({train, stops, run, error, loading, close, onRun, onReport}) {
  const dialog = useRef(null)
  const [date,updateDate] = useState(run)
  function setDate(value) {
    updateDate(value)
    if (value) onRun(value)
  }
  const [info,setInfo] = useState(null)
  useEffect(() => {
    const el = dialog.current
    el.showModal()
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { el.close(); document.body.style.overflow = overflow }
  },[])
  return createPortal(<dialog ref={dialog} className="rbSchedule" aria-labelledby="rbTitle" onCancel={close}>
    <div className="rsWrap">
      <div className="rsTop">
        <button type="button" aria-label="Back to route finder" onClick={close}><ArrowLeft /></button>
        <div><small>RailBuddy · Train schedule</small>
          <h2 id="rbTitle">{train}{(stops[0]?.trainName || info?.trainName) && ' · '+(stops[0]?.trainName || info.trainName)}</h2></div>
      </div>
      {stops.length ? <>
        <div className="rsRoute">
          <div><strong>{stops[0].name} → {stops.at(-1).name}</strong>
          <small>{stops.length} stops · Times in IST</small></div>
          <label>Train starts on<input type="date" value={date} onChange={e=>setDate(e.target.value)} /></label>
        </div>
        {date && Number.isFinite(Date.parse(date+'T00:00:00+05:30')) ?
          <Route key={date} {...{date,train,stops,setInfo,setDate,onReport}} /> : <p>Choose the departure date at the first station.</p>}
      </> : <p role="status">{error || (loading ? 'Loading schedule…' : 'Schedule unavailable.')}</p>}
    </div>
  </dialog>,document.body)
}

function Route({date,train,stops,setInfo,setDate,onReport}) {
  const base = Date.parse(date+'T00:00:00+05:30')
  const [now,tick] = useState(Date.now)
  const [selected,select] = useState(null)
  const [report, setReport] = useState(null)
  const [samples, setSamples] = useState({})
  const [message,setMessage] = useState('')
  const [busy,setBusy] = useState(false)
  const [revision,refresh] = useState(0)
  const focus = useRef(null)
  const followed = useRef(false)
  const minute = (now-base)/60000
  const started = minute >= (stops[0].dep ?? 0)
  const finish = stops.at(-1).arr ?? 1440
  const activeWindow = started && minute <= finish + 1440
  const observed = report?.observed
  const fresh = observed && now >= observed-60000 && now-observed < 15*60000 && !message
  const cancelled = report?.status === 'CANCELLED'
  const running = report?.status === 'RUNNING'
  const atStop = report?.status === 'AT_STATION'
  const current = stops.findIndex(s => s.code === report?.current)
  const next = stops.findIndex(s => s.code === report?.next)
  const index = !fresh || cancelled ? -1 : atStop ? current : running ? next : -1
  const place = report?.station || report?.current
  const label = cancelled ? 'Train cancelled' :
    !started ? 'Scheduled departure at '+clock(stops[0].dep) :
    !observed ? (busy ? 'Checking train position…' : 'Live position unavailable') :
    !fresh ? 'Last report'+(place?' near '+place:'') :
    atStop && place ? 'At '+place :
    running && place ? 'Last passed '+place :
    report.status === 'COMPLETED' ? 'Journey completed' : 'Position unavailable'
  const previous = new Date(base-86400000+19800000).toISOString().slice(0,10)
  const timed = (value) => {
    if (!value || !Number.isFinite(Date.parse(value))) return null
    return Math.round((Date.parse(value)-base)/60000)
  }
  useEffect(()=>{
    const timer = setInterval(()=>tick(Date.now()),30000)
    return ()=>clearInterval(timer)
  },[])
  useEffect(()=>{
    if (index >= 0 && !followed.current && focus.current) {
      followed.current = true
      focus.current.scrollIntoView({block:'center'})
    }
  },[index])
  useEffect(()=>{
    let active = true, pending = false
    async function check(){
      if (pending || document.hidden) return
      pending = true
      setBusy(true)
      try {
        const {data} = await backend('/rail/schedule-live?'+new URLSearchParams({train,date}))
        if (!active) return
        if (!Array.isArray(data?.stops) || data.date !== date) throw Error('No matching live report.')
        setReport(data)
        onReport({train,data})
        setInfo(data)
        setMessage('')
        setSamples(collectDelays(train,stops,data))
      } catch(e){ if(active) setMessage(e.message) }
      finally { pending=false; if(active) setBusy(false) }
    }
    setBusy(false)
    const initial = activeWindow && setTimeout(check,300)
    const repeat = activeWindow && setInterval(check,300000)
    return ()=>{active=false;clearTimeout(initial);clearInterval(repeat)}
  },[train,date,revision,activeWindow,setInfo])
  const gps = Number.isFinite(report?.lat) && Number.isFinite(report?.lon)
  return <>
    <div className="rsInfo">
      <div role="status"><strong>{label}</strong>
        {fresh && running && next>=0 && <small>Next stop · {stops[next].name}</small>}
        {observed && <small>{stamp(observed)} IST · {fresh?'Latest report':'Older report'} · {report.description}</small>}
        {gps && observed && <small>Last coordinates · {report.lat.toFixed(4)}, {report.lon.toFixed(4)}</small>}
        {message && <small>{message}</small>}
        {started && !activeWindow && <small>Outside the live tracking window</small>}
      </div>
      {!started && minute+1440>=stops[0].dep && minute+1440<=finish+180 && <button type="button" onClick={()=>setDate(previous)}>Check previous departure · {previous}</button>}
      {index>=0 && <button type="button" onClick={()=>focus.current?.scrollIntoView({block:'center'})}>Find train</button>}
      {activeWindow && <button type="button" disabled={busy} onClick={()=>refresh(n=>n+1)}><RefreshCw size={16}/>Refresh</button>}
    </div>
    <p className="rsHelp">Scheduled times in IST. Updates every 5 minutes while visible during the run. Select a stop for details. Delay shows the first report, then averages up to 12 recent reports for this run, including predictions. The first stop uses departure delay. A dash means unavailable.</p>
    <table><thead><tr><th>S.no</th><th>Station</th><th>Arr.<br/>Dep.</th><th>Halt</th><th>Avg.<br/>delay</th></tr></thead>
    <tbody>{stops.map((s,i)=>{
      const start = i===0, end = i===stops.length-1
      const marker = index===i
      const values = Object.values(samples[i] || {})
      const info = report?.stops.find(r=>r.code===s.code)
      const basis = info?.basis
      const live = observed && !cancelled && ['reported','predicted','estimated'].includes(basis)
      const arr = live ? timed(info.eta) : null
      const dep = live ? timed(info.etd) : null
      const halt = !start && !end && s.arr!=null && s.dep!=null ? s.dep-s.arr : null
      const day = dayOf(s)
      return <Fragment key={i}>
        {(start || day!==dayOf(stops[i-1])) && <tr className="rsDay"><th colSpan="5"><CalendarDays size={15}/> Day {day+1} · {new Date(base+day*86400000).toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short',timeZone:'Asia/Kolkata'})}</th></tr>}
        <tr ref={marker?focus:null} className={marker?'rsHere':info?.departed?'rsPassed':''}>
          <td>{i+1}</td>
          <td><span className="rsDot">{marker && <TrainFront size={18}/>}</span>
            <button type="button" aria-pressed={selected===i} onClick={()=>select(selected===i?null:i)}>{s.name}</button>
            <small>{s.code}{marker ? (running?' · Next stop':' · At station') : info?.departed?' · Departed':''}</small>
            {basis==='cancelled' && <small>Cancelled</small>}
            {live && <small>{basis}{Number.isFinite(info.delay) ? ' · '+(info.delay===0?'On time':Math.abs(info.delay)+' min '+(info.delay>0?'late':'early')):''}</small>}
            {selected===i && <small>{live?'Last update · '+stamp(observed):'No timed report for this stop'}</small>}
          </td>
          <td>{start?'Start':clock(s.arr)}{arr!=null && <small>{clock(arr)}{Math.floor(arr/1440)>day?' +1d':''}</small>}<br/>{end?'End':clock(s.dep)}{s.dep!=null && Math.floor(s.dep/1440)>day?' +1d':''}{dep!=null && <small>{clock(dep)}{Math.floor(dep/1440)>day?' +1d':''}</small>}</td>
          <td>{halt==null?'—':halt+'m'}{arr!=null&&dep!=null&&dep>=arr&&halt!=null&&dep-arr!==halt&&<small>{dep-arr}m</small>}</td>
          <td>{delayText(values)}{values.length > 0 && <small style={{display:'block'}}>{values.length===1?'1 report':'Avg · '+values.length}</small>}</td>
        </tr>
      </Fragment>
    })}</tbody></table>
  </>
}

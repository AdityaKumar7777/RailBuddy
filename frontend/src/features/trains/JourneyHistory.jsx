import { useEffect, useState } from 'react'
import { History, ChevronDown } from 'lucide-react'
import { journeyHistoryKey } from '../../services/backend'

const format = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short',
  hour: '2-digit', minute: '2-digit', second: '2-digit',
})

function read(key) {
  try {
    const items = JSON.parse(sessionStorage.getItem(key) || '[]')
    return Array.isArray(items) ? items.filter(e => e && Number.isFinite(e.at) && typeof e.text === 'string') : []
  } catch {
    return []
  }
}

export default function JourneyHistory({ trip, watches, watch, train, test, status, message, error, margin }) {
  const key = journeyHistoryKey(trip)
  const [items, setItems] = useState(() => read(key))
  const [expanded, setExpanded] = useState(false)
  const id = train?.id
  const monitoring = watch ? watch.input.notify ? 'Alerts on' : 'Muted' : 'Alerts off'
  const type = test ? 'Test' : error ? 'Service' : watch ? 'Monitor' : 'Schedule'
  const text = test
    ? `${id} · ${status} · ${test.cancelled ? 'Connection cancelled' : 'First train +' + test.delay + ' min · Connection +' + test.second + ' min · Report age ' + test.age + ' min'}`
    : error ? error : id ? `${id} · ${status} · ${monitoring} · ${message}` : message
  const detail = margin != null && !train?.past && !train?.excluded && !error
    ? ' · ' + Math.abs(margin) + (margin < 0 ? ' min short' : ' min spare') : ''
  const summary = text + detail
  const fingerprint = JSON.stringify([type, text, test])

  useEffect(() => {
    const timer = setTimeout(() => {
      const at = Date.now()
      setItems(previous => {
        const latest = previous.find(item => item.type !== 'Alert')
        const updates = []
        if (latest?.fingerprint !== fingerprint) {
          updates.push({ at, type, text: summary, fingerprint })
        }
        const ids = new Set(previous.map(item => item.id))
        for (const w of watches) {
          for (const alert of w.alerts) {
            if (!ids.has(alert.id)) updates.push({ ...alert, type: 'Alert' })
          }
        }
        if (!updates.length) return previous
        return [...updates, ...previous].sort((a,b) => b.at - a.at).slice(0, 50)
      })
    }, test ? 250 : 0)
    return () => clearTimeout(timer)
  }, [type, summary, watches, test, fingerprint])

  useEffect(() => {
    try { sessionStorage.setItem(key, JSON.stringify(items)) } catch { /* Memory only */ }
  }, [items, key])

  return (
    <section className="panel journey-history">
      <button className="history-heading" type="button" aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}>
        <History size={19}/><strong>Alert history</strong>
        <span>{monitoring}</span><ChevronDown size={18}/>
      </button>
      <div aria-live="polite">
        {items.slice(0, expanded ? items.length : 2).map((item,i) => (
          <div className="history-entry" key={item.id || item.at + '-' + i}>
            <time dateTime={new Date(item.at).toISOString()}>{format.format(item.at)}</time>
            <b data-kind={item.type}>{item.type}</b>
            <span>{item.text}</span>
          </div>
        ))}
      </div>
      {items.length > 2 && <button type="button" className="ct-link" onClick={() => setExpanded(!expanded)}>
        {expanded ? 'Show latest two' : 'Show all ' + items.length + ' updates'}
      </button>}
      {expanded && <p>Times in IST. Schedule checks and tests stay in this tab. Alert entries come from the journey monitor.</p>}
    </section>
  )
}

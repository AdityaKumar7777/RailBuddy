import { useEffect, useState, useRef } from 'react'
import ProviderForm from './ProviderForm'

import { backend, cloud, serverEnabled } from '../../services/backend'
const time = (n) =>
  n == null
    ? 'Unknown'
    : new Date(n).toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
export default function ServerJourneys() {
  const [list, setList] = useState([]),
    [busy, setBusy] = useState(false),
    [error, problem] = useState('')
  const [loadError, setLoadError] = useState('')
  const seq = useRef(0)
  async function load() {
    const req = ++seq.current
    try {
      const rows = await backend('/journeys')
      if (req === seq.current) {
        setLoadError('')
        setList(rows.filter(row => row.input.mode === "provider"))
      }
    } catch (e) {
      if (req === seq.current) setLoadError(e.message)
    }
  }
  useEffect(() => {
    if (!serverEnabled || busy) return
    load()
    const id = setInterval(load, cloud ? 12000 : 3000)
    return () => {
      clearInterval(id)
      seq.current++
    }
  }, [busy])
  if (!serverEnabled) return <p className="panel p-5">Open the full RailBuddy server to search train schedules.</p>
  async function act(path, method, body) {
    setBusy(true)
    problem('')
    try {
      const result = await backend('/journeys' + path, method, body)
      if (result?.emailDelivery === 'pending') problem('Check your inbox for the AWS confirmation link to receive personal email alerts.')
      if (result?.emailDelivery === 'blocked') problem('In-app alerts are on. Email delivery is unavailable for this account.')
      await load()
    } catch (e) {
      if (method === 'POST' && !path) throw e
      problem(e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <ProviderForm busy={busy} submit={data => act('', 'POST', data)} watches={list}
        toggle={watch => act('/' + watch.id + '/alerts', 'PUT', { enabled: !watch.input.notify })}
        problem={loadError} />
      {error && <p role="alert" className="fog-notice">{error}</p>}
      {list.length > 0 && <details className="panel rb-inbox">
        <summary>Manage monitored journeys ({list.length})</summary>
        <div className="rb-info">
        {list.map((j) => {
          const p = j.result,
            path = '/' + j.id
          return (
            <article
              key={j.id}
              className="rounded-xl bg-slate-50 border border-slate-200 p-4 grid gap-2"
            >
              <div className="flex justify-between gap-3 flex-wrap">
                <strong>
                  {j.input.incoming} → {j.input.final} · {p.from} to {p.to}
                </strong>
                <b>
                  {p.source} · {p.status}
                </b>
              </div>
              <p>
                Transfer arrival {p.arrival == null && p.scheduledArrival ? time(p.scheduledArrival) + ' (scheduled)' : time(p.arrival)} · Departure {time(p.departure)}{p.source === 'PROVIDER' && p.departure === p.scheduled ? ' (scheduled)' : ''} · PF {p.platform} ·{' '}
                {p.walk} min walk
              </p>
              <p>
                At {p.to} {p.destinationArrival == null && p.scheduledDestination ? time(p.scheduledDestination) + ' (scheduled)' : time(p.destinationArrival)} · Report age{' '}
                {p.age === null ? 'unknown' : p.age + ' min'}
              </p>
              <p>{p.reason}</p>
              {p.options.length > 0 && (
                <div className="rounded-xl bg-amber-50 border border-amber-300 px-4 py-3">
                  <strong>
                    Best backup to {p.to} · {p.options[0].id} {p.options[0].name}
                  </strong>
                  <p>
                    {time(p.options[0].dep)} → {time(p.options[0].arr)} IST · PF {p.options[0].pf} ·{' '}
                    {p.options[0].spare} min spare
                  </p>
                  {p.source !== 'SIMULATED' && (
                    <small>Confirm the service and seat availability before switching.</small>
                  )}
                </div>
              )}
              {p.options.length ? (
                <details>
                  <summary>Compare {p.options.length} backups</summary>
                  {p.options.map((t) => (
                    <div key={t.id} className="flex justify-between items-center gap-3 flex-wrap py-2">
                      <span>
                        {t.id} · {t.name} · {time(t.dep)} → {time(t.arr)} · {t.spare} min spare ·{' '}
                        {t.seat === 'Demo' ? '₹' + t.fare : 'Check service and seats'}
                      </span>
                      <button
                        className="ct-link"
                        disabled={busy}
                        onClick={() =>
                          act(path + '/backup', 'PUT', { train: j.pick === t.id ? null : t.id })
                        }
                      >
                        {j.pick === t.id ? 'Clear saved backup' : 'Save ' + t.id}
                      </button>
                    </div>
                  ))}
                </details>
              ) : (
                <p>No confirmed alternative. Check with the station.</p>
              )}
              {j.alerts.map((a) => (
                <p key={a.id} className="text-sm border-t border-slate-200 pt-2">
                  {time(a.at)} · {a.text}
                </p>
              ))}
              <div className="flex gap-4 flex-wrap">
                {j.input.replay && j.step < 4 && (
                  <button
                    className="ct-link"
                    disabled={busy}
                    onClick={() => act(path + '/next', 'POST')}
                  >
                    Next report ({j.step + 1}/4)
                  </button>
                )}
                <button
                  className="ct-link"
                  disabled={busy}
                  onClick={() => act(path + '/alerts', 'PUT', { enabled: !j.input.notify })}
                >
                  {j.input.notify ? 'Mute alerts' : 'Enable alerts'}
                </button>
                <button className="ct-link" disabled={busy} onClick={() => act(path, 'DELETE')}>
                  Stop watch
                </button>
              </div>
            </article>
          )
        })}
      </div>
      </details>}
    </>
  )
}

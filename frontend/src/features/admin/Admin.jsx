import { example, checkConnection, conditionsFor, clock } from '../trains/connection'
import { useState } from 'react'
import {
  Boxes,
  ShieldCheck,
  TriangleAlert,
  Radio,
  Signal,
  SignalLow,
  ArrowRight,
  Clock3,
  PackageCheck,
} from 'lucide-react'
import { batchId, batches, batchState, countdown, duration, rescueOptions } from '../../model'
import { Button, Modal, Notice, PageHeading, useNow } from '../../components/shared'

const localTime = (ms) =>
  new Date(ms).toLocaleTimeString('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
  })
const formatDelay = (n) => (n ? '+' + duration(n) : 'No delay')

function Reroute({ batch, close, confirm }) {
  const [options] = useState(() => rescueOptions(batch, Date.now()))
  const [selected, select] = useState(options[0])
  return (
    <Modal title="Reroute package" close={close}>
      <p className="muted text-sm">
        {batchId(batch)} · {batch.count} parcels · {batch.location}
      </p>
      <h3 className="mt-5 mb-3">On-time connections</h3>
      {options.length ? (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            confirm(selected)
          }}
        >
          <div className="grid gap-3">
            {options.map((t) => (
              <label key={t.train} className={'radio-card ' + (t === selected ? 'checked' : '')}>
                <input
                  type="radio"
                  name="train"
                  value={t.train}
                  checked={t === selected}
                  onChange={() => select(t)}
                />
                <div className="grid gap-1">
                  <strong>
                    {t.name} · {t.train}
                  </strong>
                  <span className="muted text-sm">
                    PF {batch.pf} → PF {t.pf} · {t.walk} min transfer
                  </span>
                  <span className="text-sm">
                    Departs {localTime(t.departure)} · Delivery by {localTime(t.eta)}
                  </span>
                </div>
              </label>
            ))}
          </div>
          <p className="muted my-4 text-sm">
            Times in IST. Confirming adds a simulated instruction to the station staff dispatch log.
          </p>
          <Button type="submit" className="w-full">
            Confirm transfer <ArrowRight />
          </Button>
        </form>
      ) : (
        <Notice tone="amber">No available connection can meet this deadline.</Notice>
      )}
    </Modal>
  )
}

export default function Admin({ ops, setOps, reset }) {
  const now = useNow()
  const [dialog, open] = useState(null)
  const sample = example('12002')
  const affected = checkConnection(sample, conditionsFor(sample, ops.simulated))
  const rows = batches.map((b) => batchState(b, ops, now))
  const current = rows.find((r) => r.id === dialog)
  const rescued = ops.log.reduce((n, t) => n + t.count, 0)
  const metrics = [
    ['Active Prime batches', rows.length, Boxes, 'blue'],
    ['Batches at risk', rows.filter((r) => r.risk).length, TriangleAlert, 'amber'],
    ['Parcels rescued', rescued, ShieldCheck, 'green'],
  ]
  function confirm(t) {
    const log = {
      ...t,
      id: current.id,
      location: current.location,
      count: current.count,
      source: current.train,
      at: Date.now(),
    }
    setOps({ ...ops, log: [log, ...ops.log] })
    open(null)
  }
  return (
    <div className="wrap ops">
      <PageHeading
        title="Prime rescue dashboard"
        description="Track rail shipments and protect 24-hour delivery deadlines."
      >
        <span className="badge blue">
          <Radio size={16} />
          Live simulation · IST
        </span>
      </PageHeading>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 md:gap-5">
        {metrics.map(([title, value, Icon, color]) => (
          <div key={title} className="panel metric-box flex items-center gap-4">
            <span className={'grid place-items-center rounded-xl ' + color}>
              <Icon size={25} />
            </span>
            <div>
              <div className="muted font-medium text-sm">{title}</div>
              <strong
                className={
                  'text-3xl tracking-tight ' +
                  (color === 'amber' ? 'risk' : color === 'green' ? 'safe' : '')
                }
              >
                {value}
              </strong>
            </div>
          </div>
        ))}
      </div>
      <section className="panel mt-5 p-5">
        <h3>Shared disruption · Train 12002</h3>
        <p className="text-sm muted mt-2">
          Passenger example · New Delhi to Agra Cantt · {affected.status} for train 12004.{' '}
          {ops.simulated
            ? 'One delay affects both this connection and batch AMZ-PRIME-104.'
            : 'Simulate a delay to see passenger and parcel impact together.'}
        </p>
        <p className="text-sm mt-2">
          Expected arrival {clock(affected.arrival)} ·{' '}
          {affected.best
            ? 'Backup ' +
              affected.best.name +
              ' at ' +
              clock(affected.best.dep) +
              ' on PF ' +
              affected.best.pf
            : 'Ask station staff about later departures.'}
        </p>
      </section>
      {ops.simulated > 0 && !rows[0].transfer && (
        <Notice className="mt-5" tone="red">
          <strong>Train 12002 delayed by 3 more hours.</strong> Patchy signal near New Delhi. Reroute
          AMZ-PRIME-104 to prevent a projected SLA breach.
        </Notice>
      )}
      {ops.log.length > 0 && (
        <Notice className="mt-5">
          Station staff notified in the simulation. {batchId(ops.log[0])} is now on train{' '}
          {ops.log[0].train}.
        </Notice>
      )}
      <div className="flex items-center justify-between mt-8 mb-4 gap-3">
        <h2>Prime batches</h2>
        {ops.log.length > 0 && !ops.simulated && (
          <Button variant="outline" onClick={reset}>
            Reset demo
          </Button>
        )}
      </div>
      <div className="panel batch-panel overflow-hidden">
        <table className="w-full text-left ops-table">
          <thead>
            <tr>
              {[
                'Batch ID',
                'Train & location',
                'Delay & signal',
                'SLA remaining',
                'Risk status',
                'Action',
              ].map((title) => (
                <th key={title}>{title}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const patchy = row.age > 15
              const Icon = patchy ? SignalLow : Signal
              return (
                <tr key={row.id}>
                  <td>
                    <strong>{batchId(row)}</strong>
                    <small>{row.count} parcels</small>
                  </td>
                  <td>
                    <strong>Train {row.train}</strong>
                    <small>{row.location}</small>
                  </td>
                  <td>
                    <strong className={row.risk ? 'risk' : ''}>{formatDelay(row.delay)}</strong>
                    <small className={patchy ? 'risk' : ''}>
                      <Icon size={15} />
                      {patchy ? 'Patchy · ' : ''}
                      {row.age ? row.age + 'm ago' : 'Just now'}
                    </small>
                  </td>
                  <td>
                    <div className="flex items-center gap-2 font-semibold tabular-nums">
                      <Clock3 size={16} />
                      {countdown((row.due - now) / 1000)}
                    </div>
                    <small>ETA {localTime(row.eta)} IST</small>
                  </td>
                  <td>
                    <span
                      className={
                        'badge ' + (row.risk ? (row.status === 'At risk' ? 'amber' : 'red') : 'green')
                      }
                    >
                      {row.status}
                    </span>
                  </td>
                  <td>
                    {row.risk ? (
                      <Button onClick={() => open(row.id)}>Reroute package</Button>
                    ) : (
                      <span className="muted text-sm">{row.transfer ? 'Dispatched' : 'Monitoring'}</span>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {current && <Reroute batch={current} close={() => open(null)} confirm={confirm} />}
      <h2 className="mt-8 mb-4">Station staff dispatch log</h2>
      <div className="panel p-5 grid gap-4">
        {ops.log.length ? (
          ops.log.map((item) => (
            <div className="flex gap-3 items-start" key={item.id}>
              <PackageCheck size={22} className="safe" />
              <div>
                <p>
                  <strong>{item.location} staff notified</strong> · {localTime(item.at)} IST
                </p>
                <p className="text-sm muted mt-1">
                  Transfer {batchId(item)} ({item.count} parcels) from train {item.source} to train{' '}
                  {item.train} on platform {item.pf}. Delivery by {localTime(item.eta)} IST.
                </p>
              </div>
            </div>
          ))
        ) : (
          <p className="muted">No transfers yet. Confirm a reroute to see the dispatch details here.</p>
        )}
      </div>
    </div>
  )
}

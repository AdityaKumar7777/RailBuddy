import { useState, useRef } from 'react'
import {
  Clock3,
  BellRing,
  TrainFront,
  Star,
  Signal,
  SignalLow,
  Bell,
  BellOff,
  ChevronDown,
  Footprints,
  Check,
  CloudFog,
  ArrowRight,
  RotateCcw,
  Play,
  History,
  Route,
  SlidersHorizontal,
} from 'lucide-react'
import { Button, Pick } from '../../components/shared'
import { station } from '../../model'
import JourneyForm from './JourneyForm'
import Backups, { tone } from './Backups'
import { clock, serviceName } from './connection'
import { replay } from './monitor'
import { evaluate } from './evaluate'
import './connection.css'

function Evidence() {
  const [data, setData] = useState(null)
  return (
    <details
      className="ct-conditions"
      onToggle={(e) => {
        if (e.currentTarget.open && !data) setData(evaluate())
      }}
    >
      <summary>
        <Signal size={17} />
        Compare alert rules · 600 simulations
        <ChevronDown size={18} />
      </summary>
      {data && (
        <div className="rb-info">
          <p>
            We test the same 600 synthetic New Delhi transfers for both rules. A false alert means the
            passenger ultimately made the train. These results measure the simulation only.
          </p>
          <div className="rb-table">
            <table>
              <thead>
                <tr>
                  <th>Rule</th>
                  <th>Misses flagged</th>
                  <th>Misses without warning</th>
                  <th>False alerts</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map((r) => (
                  <tr key={r.rule}>
                    <th>{r.rule}</th>
                    <td>{r.caught}</td>
                    <td>{r.missed}</td>
                    <td>{r.falseAlerts}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            {data.reachable} of {data.offered} suggested backups remained reachable in the simulated
            outcome. The fixed rule adds five minutes after 15 minutes of silence. Fog Mode trades more
            alerts for fewer missed warnings.
          </p>
        </div>
      )}
    </details>
  )
}

function Row({ label, children }) {
  return (
    <div className="ct-row">
      <span>{label}</span>
      <strong>{children}</strong>
    </div>
  )
}
function Conditions({ guard: g }) {
  const { plan, values: v, adjust, frame, seconds, affected } = g
  const set = (key, val) => adjust({ ...v, age: Math.min(240, v.age), [key]: val })
  return (
    <section className="panel rb-demo">
      <div className="rb-demo-head">
        <span>
          <CloudFog size={21} />
          <strong>Fog Mode demo</strong>
        </span>
        <span className="rb-phase">
          {affected
            ? 'Admin incident · Train 12002'
            : frame
              ? frame[1] + ' · ' + Math.min(28, seconds) + ' / 28 s'
              : 'Simulated timetable · IST'}
        </span>
        <button
          type="button"
          onClick={g.run}
          title="Load sample trip, clear backup and start in-app alerts"
          className="ct-link"
        >
          <Play size={15} fill="currentColor" />
          {frame ? 'Replay' : 'Run'} 28s scenario
        </button>
        {(frame || !affected) && (
          <button className="ct-link" onClick={g.reset} type="button">
            <RotateCcw size={14} />
            Reset
          </button>
        )}
      </div>
      {frame && (
        <ol className="rb-progress">
          {replay.map(([s, name]) => (
            <li
              key={s}
              className={seconds >= s ? 'passed' : ''}
              aria-current={s === frame[0] ? 'step' : undefined}
            >
              {name}
            </li>
          ))}
        </ol>
      )}
      {affected ? (
        <p className="rb-info">
          The same delay affects parcel batch AMZ-PRIME-104. Reset the incident in Admin Ops to restore
          the timetable.
        </p>
      ) : (
        <details className="ct-conditions">
          <summary>
            <SlidersHorizontal size={17} />
            Test different conditions
            <ChevronDown size={18} />
          </summary>
          <div className="ct-simulation">
            {[
              ['delay', 'First train delay', 240],
              ['age', 'Last update', 120],
              ['trend', 'Delay gained in 10 min', 30],
              ['secondDelay', 'Connecting train delay', 120],
            ].map(([key, label, max]) => (
              <label key={key}>
                <Row label={label}>
                  {v[key]} min{key === 'age' ? ' ago' : ''}
                </Row>
                <input
                  type="range"
                  aria-label={label}
                  min="0"
                  max={Math.max(max, Math.min(v[key], 240))}
                  value={v[key]}
                  onChange={(e) => set(key, +e.target.value)}
                />
              </label>
            ))}
            <Pick label="Station crowd" value={v.crowd} onChange={(e) => set('crowd', e.target.value)}>
              {['Light', 'Normal', 'Heavy'].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Pick>
            {[
              ['changed', 'Move departure platform'],
              ['cancelled', 'Cancel booked train'],
              ['backupIssue', 'Cancel backup 22436'],
            ].map(([k, label]) =>
              k === 'backupIssue' && !plan.options.some((t) => t.id === '22436') ? null : (
                <label key={k} className="rb-check">
                  <input type="checkbox" checked={v[k]} onChange={(e) => set(k, e.target.checked)} />
                  {label}
                </label>
              ),
            )}
          </div>
          <p className="rb-info">
            Replay loads the New Delhi sample journey, turns on in-app alerts and clears your saved
            backup. Adjusting any condition stops playback.
          </p>
        </details>
      )}
      <Evidence />
    </section>
  )
}

function Inbox({ guard: g }) {
  const { events, mode, push, local, problem } = g
  return (
    <details className="panel rb-inbox">
      <summary>
        <History size={18} />
        Alert history ({events.length})
        <span>
          {mode}
          {push ? ' · Push on' : ''}
        </span>
        <ChevronDown size={18} />
      </summary>
      <div className="rb-info">
        <p>
          {local
            ? 'Keep the local server running to check your journey for four hours after the last change. Alerts continue after sign-out. Turn them off on shared computers. Push needs internet and browser permission.'
            : 'In-app alerts work across passenger pages while RailBuddy is open. The downloadable version adds server monitoring and optional Web Push.'}
        </p>
        {local && g.watch.enabled && !push && (
          <button type="button" className="ct-link" onClick={g.enablePush}>
            Enable browser push
          </button>
        )}
        {problem && <p role="status">{problem}</p>}
        {!events.length ? (
          <p>Changes to risk, platforms and recommended trains will appear here when alerts are on.</p>
        ) : (
          events.map((e) => (
            <div className="rb-event" key={e.key + e.at}>
              <time>{new Date(e.at).toLocaleTimeString()}</time>
              <strong>{e.reason}</strong>
              <span>{e.text}</span>
            </div>
          ))
        )}
      </div>
    </details>
  )
}
function Cards({ guard: g, choose }) {
  const { watch, values: v, plan: p, selected } = g
  const { trip: t, status, best, spare, nominal } = p
  const safe = status === 'Safe',
    cancel = v.cancelled,
    urgent = cancel || status === 'High risk'
  const Icon = v.age >= 15 ? SignalLow : Signal
  const title = cancel
    ? 'Train cancelled'
    : status === 'Uncertain'
      ? 'Timing uncertain'
      : nominal < 0
        ? 'Short by ' + -nominal + ' min'
        : spare + ' min to spare'
  const message = cancel
    ? 'Check a replacement before travelling.'
    : safe
      ? 'Stay with your booked train.'
      : status === 'Tight'
        ? 'Go straight to your next platform.'
        : status === 'Uncertain'
          ? 'Verify the latest times at the station.'
          : best
            ? 'Check the backup before you switch.'
            : 'Ask station staff for another route.'
  return (
    <>
      <div className="ct-cards">
        <section className="panel ct-box">
          <h2>
            <Clock3 />
            First train<span className="ct-demo">Demo data</span>
          </h2>
          <div className={'ct-title ' + (v.delay ? 'risk' : 'safe')}>
            {v.delay ? v.delay + ' min late' : 'On time'}
          </div>
          <p>
            {serviceName(t.incoming)} · {t.incoming}
          </p>
          <div className="ct-math">
            <Row label="Scheduled arrival">{clock(t.due)}</Row>
            <Row label="Arrival window">
              {clock(p.arrival)} – {clock(p.latest)}
            </Row>
            <Row label="Delay trend">{v.trend ? '+' + v.trend + ' min in 10 min' : 'Stable'}</Row>
          </div>
          <div className={'ct-signal ' + (v.age >= 15 ? 'amber' : 'green')}>
            <Icon size={17} />
            Last report · {v.age ? v.age + ' min ago' : 'just now'}
          </div>
        </section>
        <section aria-live="polite" className={'panel ct-box ct-verdict ct-' + tone[status]}>
          <h2>
            <BellRing />
            Connection<span className={'badge ' + tone[status]}>{status}</span>
          </h2>
          <div className="ct-title">{title}</div>
          <p>{message}</p>
          <div className="ct-math">
            <Row label={'Train ' + t.final + (v.secondDelay ? ' (+' + v.secondDelay + ' min)' : '')}>
              {cancel ? 'Cancelled' : clock(p.departure)}
            </Row>
            <Row
              label={
                <>
                  <Footprints size={15} />
                  PF {t.platform}
                  <ArrowRight size={14} />
                  PF {t.departurePlatform}
                </>
              }
            >
              {p.walk} min walk
            </Row>
            <Row label={p.via}>{p.extra} min buffer</Row>
          </div>
          <button className="ct-link ct-alert" aria-pressed={watch.enabled} onClick={g.toggle}>
            {watch.enabled ? <BellOff size={16} /> : <Bell size={16} />}
            {watch.enabled ? 'Turn off alerts' : 'Turn on alerts'}
          </button>
        </section>
        <section
          className={'panel ct-box rb-backup ' + (best && urgent ? 'ct-best' : '')}
          aria-label="Best backup train"
        >
          <h2>{best ? <Star fill="currentColor" /> : <TrainFront />}Best backup train</h2>
          {best ? (
            <>
              <div className="ct-title ct-name">{best.name}</div>
              <p className="ct-service">
                {best.id} · <strong>{clock(best.dep)}</strong> · <strong>Platform {best.pf}</strong>
              </p>
              <div className="ct-math">
                <Row label={'Arrive at ' + t.to}>
                  {clock(best.arr)} · ₹{best.fare}
                </Row>
                <Row label={best.walk + ' min walk'}>{best.spare} min spare</Row>
                <span className="rb-reason">{p.reason}</span>
              </div>
              <Button
                className="ct-select"
                variant={selected?.id === best.id ? 'selected' : urgent ? 'primary' : 'outline'}
                onClick={() => choose(best)}
              >
                {selected?.id === best.id ? (
                  <>
                    <Check />
                    Backup saved
                  </>
                ) : (
                  'Save backup'
                )}
              </Button>
            </>
          ) : (
            <>
              <div className="ct-title ct-name">No reachable backup</div>
              <p>Ask station staff about later services to {station(t.to).name}.</p>
            </>
          )}
        </section>
      </div>
      {v.changed && (
        <p className="ct-fog" role="status">
          Platform update · Train {t.final} now leaves from platform {t.departurePlatform}. Your walk has
          been recalculated.
        </p>
      )}
      <details className="panel rb-why">
        <summary>
          <Route size={18} />
          Why this alert?
          <span>
            {v.age >= 30 ? 'Stale report' : p.wait + ' min gap'} · {p.via}
          </span>
          <ChevronDown size={18} />
        </summary>
        <div className="rb-info">
          <p>
            <strong>{p.warn ? 'Alert recommended' : 'Quiet monitoring'} · </strong>
            {cancel
              ? 'Cancellation always triggers an alert.'
              : 'We allow ' +
                p.pressure +
                ' min for further delay based on report age and recent delay growth. A margin of 3 min or less after that allowance triggers a warning. Platform and saved train changes can also trigger alerts.'}
          </p>
          <p>
            {cancel
              ? 'The second train has been cancelled.'
              : p.wait +
                ' min between trains − ' +
                p.walk +
                ' min walking − ' +
                p.uncertainty +
                ' min for possible delay growth − ' +
                p.spread +
                ' min for walking variation = ' +
                spare +
                ' min in the cautious estimate.'}
          </p>
          <p>
            {t.profile} · {v.crowd} crowd. The arrival window widens as reports age and delays grow.
            After 30 minutes without a report, we stop calling a connection safe. A negative margin even
            before the buffer triggers high risk.
          </p>
          <p>
            Backups need enough time for the entire transfer. We prefer a margin of 10 minutes, then
            regular services, then your choice of ranking. Sample fares, seats and station layouts are
            illustrative.
          </p>
        </div>
      </details>
    </>
  )
}
export default function Trains({ guard: g }) {
  const [dirty, setDirty] = useState(false)
  const results = useRef(null),
    steps = useRef(null)
  const { watch, plan, selected } = g
  const { trip } = plan
  function go(ref) {
    requestAnimationFrame(() =>
      ref.current?.scrollIntoView({ block: ref === results ? 'start' : 'nearest' }),
    )
  }
  function choose(t) {
    if (t.feasible) {
      g.select(t.id)
      go(steps)
    }
  }
  return (
    <>
      <div className="hero">
        <div className="wrap">
          <h1>Catch your next train</h1>
          <p>Check your transfer time and get a warning if your connection is at risk.</p>
        </div>
      </div>
      <div className="wrap train-page ct-page">
        <JourneyForm
          key={watch.replayAt}
          guard={g}
          dirty={dirty}
          setDirty={setDirty}
          submit={(t) => {
            if (dirty) g.change(t)
            setDirty(false)
            go(results)
          }}
        />
        {dirty ? (
          <div className="panel ct-pending" role="status">
            Check your connection to apply changes. Existing alerts still follow your saved journey.
          </div>
        ) : (
          <div ref={results} style={{ scrollMarginTop: '12px' }}>
            <Cards guard={g} choose={choose} />
            <div ref={steps}>
              {selected ? (
                <section className="panel ct-steps">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <h3>
                      <Check size={17} />
                      Backup saved · {selected.name} ({selected.id})
                    </h3>
                    <button className="ct-link" onClick={() => g.select(null)}>
                      Clear selection
                    </button>
                  </div>
                  <ol>
                    <li>
                      Arrive at {station(trip.from).name} on PF {trip.platform} around{' '}
                      {clock(plan.arrival)}.
                    </li>
                    <li>
                      {selected.via} · Allow {selected.walk + selected.spread} min to reach PF{' '}
                      {selected.pf}.
                    </li>
                    <li>
                      Check your ticket and board before {clock(selected.dep)} for{' '}
                      {station(trip.to).name}.
                    </li>
                  </ol>
                  <p>
                    Saving a plan does not book a ticket. Verify the platform and seat with station
                    staff.
                  </p>
                </section>
              ) : watch.pick ? (
                <div className="ct-fog" role="alert">
                  Saved backup unavailable. Check the new recommendation.{' '}
                  <button className="ct-link" onClick={() => g.select(null)}>
                    Dismiss
                  </button>
                </div>
              ) : null}
            </div>
            {g.recent && (
              <div className="ct-fog" role="status">
                <BellRing size={17} />
                <span>
                  <strong>{g.recent.reason} · </strong>
                  {g.recent.text}
                </span>
              </div>
            )}
            <Inbox guard={g} />
            <Conditions guard={g} />
            <Backups
              key={trip.incoming + trip.final + trip.date}
              trip={trip}
              plan={plan}
              choose={choose}
              chosen={selected}
            />
          </div>
        )}
      </div>
    </>
  )
}

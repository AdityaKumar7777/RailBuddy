import RouteSearch from './RouteSearch'
import { useState } from 'react'
import {
  TriangleAlert,
  ArrowLeftRight,
  Search,
  ArrowRight,
  MapPin,
  Check,
  Play,
  CircleAlert,
  SlidersHorizontal,
  ChevronDown,
} from 'lucide-react'
import { Button, Field, Pick, Modal } from '../../components/shared'

import {
  inbound,
  compareServices,
  destinations,
  stopName,
  findIn,
  clock,
  profiles,
  priorities,
  journey,
  validateTrip,
  validDate,
  conditionsFor,
} from './connection'

export default function JourneyForm({ guard, dirty, setDirty, submit, comparing, setComparing }) {
  const { watch, values } = guard
  const [form, edit] = useState(watch.trip)
  const [checked, mark] = useState(false)
  const first = findIn(form.incoming)

  const stops = validDate(form.date) ? destinations(first, form.date) : []

  const matches = compareServices(form, watch, values, guard.disruption)
  const second = matches.find((t) => t.id === form.final)
  const issue = validateTrip(form)
  function change(key, value) {
    const next = { ...form, [key]: value }
    if (validDate(next.date)) {
      const choices = destinations(findIn(next.incoming), next.date)
      if (!choices.includes(next.to)) next.to = choices[0] || ''
      const available = compareServices(next, watch, values, guard.disruption)
      if (!available.some((t) => t.id === next.final && t.available))
        next.final = available.find((t) => t.available)?.id || ''
    }
    edit(next)
    setDirty(
      ['incoming', 'to', 'final', 'date', 'priority', 'profile'].some((k) => next[k] !== watch.trip[k]),
    )
    mark(false)
  }
  const live =
    first.id === watch.trip.incoming && watch.trip.date === form.date
      ? values
      : conditionsFor(form, guard.disruption)
  const transfers = [...new Set(inbound.map((t) => t.from))]
  const stationLabel = (code) => stopName(code) + ' (' + code + ')'
  const stationOption = (code) => ({ value: code, label: stationLabel(code) })
  const valid = !issue && second
  const gap = valid ? second.dep - first.due - live.delay : null
  return (
    <form
      className="panel ct-form"
      onSubmit={(e) => {
        e.preventDefault()
        if (issue) return
        submit(journey(form))
        mark(true)
      }}
    >
      <div className="fog-finder">
        <div className="fog-heading">
          <h2>
            <Search size={19} />
            Fog disruption route finder
          </h2>
          <span>
            <Check size={14} /> Auto-matched from demo timetable
          </span>
        </div>
        <div className="fog-pair">
          <div>
            <RouteSearch
              label="Current train"
              placeholder="Type train number or name"
              value={first.id}
              options={inbound.map((t) => ({ value: t.id, label: t.id + ' · ' + t.name }))}
              onSelect={(id) => change('incoming', id)}
            />
            <small className={live.delay ? 'fog-delay' : ''}>
              {live.delay ? live.delay + ' min late' : 'On time'} · Last report {live.age} min ago
            </small>
          </div>
          <div>
            <RouteSearch
              label="Current station"
              placeholder="Type station name or code"
              value={first.id}
              options={inbound.map((t) => ({ value: t.id, label: stationLabel(t.origin) }))}
              onSelect={(id) => change('incoming', id)}
            />
            <small>Boarding station · Changing it updates your train</small>
          </div>
        </div>
        <div className="fog-search">
          <div className="fog-transfer">
            <RouteSearch
              label="Change station (transfer)"
              placeholder="Type station name or code"
              icon={MapPin}
              value={first.from}
              options={transfers.map(stationOption)}
              onSelect={(code) => change('incoming', inbound.find((t) => t.from === code).id)}
            />
          </div>
          <RouteSearch
            label="Destination station"
            placeholder="Type station name or code"
            value={form.to}
            options={stops.map(stationOption)}
            onSelect={(code) => change('to', code)}
          />
          <Field label="Transfer date">
            <input
              type="date"
              required
              value={form.date}
              onChange={(e) => change('date', e.target.value)}
            />
          </Field>
          <Button type="submit" disabled={!valid} className="fog-submit">
            {checked && !dirty ? <Check /> : <Search />}Find &amp; Compare Connections
          </Button>
        </div>
        <small>
          Changing the transfer station selects a matching route. Confirm both trains before travelling.
        </small>
        {issue && (
          <p className="ct-error" role="alert">
            <CircleAlert size={16} />
            {issue}
          </p>
        )}
        <div className="fog-line">
          <strong>{stationLabel(first.origin)}</strong>
          <span className="fog-leg">
            {first.name} · +{live.delay} min
          </span>
          <ArrowRight />
          <div>
            <strong>{stationLabel(first.from)}</strong>
            <small>
              Due {clock(first.due)} → ETA {clock(first.due + live.delay)} · PF {first.platform}
            </small>
          </div>
          <button
            type="button"
            disabled={!matches.length}
            onClick={() => setComparing(true)}
            title="Choose your connecting train"
          >
            {second ? second.id + ' · ' + second.name : 'Choose a connection'}
            <ChevronDown size={14} />
            {second && (
              <small>
                {second.arr === null ? 'Cancelled' : clock(second.dep) + ' · PF ' + second.pf}
              </small>
            )}
          </button>
          <ArrowRight />
          <div className="rb-get-off">
            <strong>{form.to ? stationLabel(form.to) : 'Destination'}</strong>
            {second?.arr != null && (
              <small>
                Arrive {clock(second.arr)} · ₹{second.fare}
                {second.terminus !== form.to ? ' · Continues to ' + stopName(second.terminus) : ''}
              </small>
            )}
          </div>
        </div>
        {valid && (
          <div className="fog-notice" role="status">
            <TriangleAlert size={16} />
            <span>
              <b>Fog Mode · </b>
              {second.arr === null
                ? 'Your connecting train is cancelled. Compare other departures.'
                : first.name +
                  (live.delay ? ' is ' + live.delay + ' min late. ' : ' is on time. ') +
                  (gap < 0
                    ? 'Arrival is after departure.'
                    : gap +
                      ' min between trains at ' +
                      first.from +
                      ' before walking and safety allowances.')}
            </span>
          </div>
        )}
      </div>
      {comparing && (
        <Modal wide title={'Trains to ' + stopName(form.to)} close={() => setComparing(false)}>
          <p className="text-sm muted">
            From {stopName(first.from)} · {form.date} · IST · Demo timetable
          </p>
          <p className="text-sm mt-2">
            Reachable trains appear first, sorted by arrival at your stop. Fares cover this leg only.
          </p>
          <div className="rb-comparison">
            {matches.map((t) => (
              <div key={t.id} className={'rb-compare-row ' + (t.id === form.final ? 'rb-active' : '')}>
                <div>
                  <strong>{t.name}</strong>
                  <small>
                    {t.id} ·{' '}
                    {t.terminus === form.to ? 'Ends here' : 'Continues to ' + stopName(t.terminus)}
                  </small>
                </div>
                <div>
                  Depart {clock(t.dep)}
                  <small>
                    PF {t.pf} · {t.reason || t.status}
                  </small>
                </div>
                <div>
                  <strong>{t.arr === null ? 'Cancelled' : 'Arrive ' + clock(t.arr)}</strong>
                  <small>
                    ₹{t.fare} to {form.to}
                  </small>
                </div>
                <Button
                  variant={t.id === form.final ? 'selected' : 'outline'}
                  disabled={!!t.reason && t.id !== form.final}
                  onClick={() => {
                    change('final', t.id)
                    setComparing(false)
                  }}
                >
                  {t.id === form.final ? 'Selected' : t.reason || 'Choose'}
                </Button>
              </div>
            ))}
          </div>
          <p className="text-sm muted mt-3">
            Choose the second train for your journey, then compare connections. This does not book a
            ticket.
          </p>
        </Modal>
      )}
      <div className="rb-actions">
        <details className="rb-prefs">
          <summary>
            <SlidersHorizontal size={16} />
            Transfer preferences{' '}
            <span>
              {form.profile} · {form.priority}
            </span>
            <ChevronDown size={16} />
          </summary>
          <div className="rb-choices">
            <Pick
              label="Walking needs"
              value={form.profile}
              onChange={(e) => change('profile', e.target.value)}
            >
              {profiles.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </Pick>
            <Pick
              label="Backup preference"
              value={form.priority}
              onChange={(e) => change('priority', e.target.value)}
            >
              {priorities.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </Pick>
            <p>
              Only connecting services in the sample timetable are listed. Times are in IST. Check the
              station board before boarding.
            </p>
          </div>
        </details>
        {!dirty && (
          <button
            type="button"
            className="rb-quick"
            onClick={guard.run}
            title="Load the sample trip, clear the saved backup and turn on in-app alerts"
          >
            <Play size={14} fill="currentColor" />
            {guard.frame
              ? guard.frame[1] + ' · ' + Math.min(guard.seconds, 28) + 's · Replay'
              : 'Run 28s delay demo'}
          </button>
        )}
      </div>
    </form>
  )
}

import { useState } from 'react'
import {
  TrainFront,
  Search,
  ArrowRight,
  CalendarDays,
  MapPin,
  Check,
  Play,
  CircleAlert,
  SlidersHorizontal,
  ChevronDown,
} from 'lucide-react'
import { Button, Field, Pick } from '../../components/shared'
import { station } from '../../model'
import {
  inbound,
  planned,
  findIn,
  findOut,
  connects,
  clock,
  profiles,
  priorities,
  journey,
  validateTrip,
  runs,
} from './connection'

export default function JourneyForm({ guard, dirty, setDirty, submit }) {
  const { plan, watch, values } = guard
  const [form, edit] = useState(watch.trip)
  const [checked, mark] = useState(false)
  const first = findIn(form.incoming)
  const matches = planned.filter((t) => connects(first, t))
  const second = findOut(form.final)
  const overnight = first.due > second.dep
  const issue = validateTrip(form)
  function change(key, value) {
    const next = { ...form, [key]: value }
    if (key === 'incoming' && !connects(findIn(value), second))
      next.final = planned.find((t) => connects(findIn(value), t)).id
    edit(next)
    setDirty(['incoming', 'final', 'date', 'priority', 'profile'].some((k) => next[k] !== watch.trip[k]))
    mark(false)
  }
  const shifted = !dirty && values.changed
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
      <div className="rb-inputs">
        <Pick
          label="Current train"
          icon={TrainFront}
          value={first.id}
          onChange={(e) => change('incoming', e.target.value)}
        >
          {inbound.map((t) => (
            <option key={t.id} value={t.id}>
              {t.id} · {t.name}
            </option>
          ))}
        </Pick>
        <Pick
          label="Connecting train"
          icon={TrainFront}
          value={second.id}
          onChange={(e) => change('final', e.target.value)}
        >
          {matches.map((t) => (
            <option key={t.id} value={t.id}>
              {t.id} · {t.name} → {t.to}
              {!runs(t, form.date, t.dep < first.due) ? ' (Mon–Fri)' : ''}
            </option>
          ))}
        </Pick>
        <Field label="Transfer date" icon={CalendarDays}>
          <input
            type="date"
            required
            value={form.date}
            onChange={(e) => change('date', e.target.value)}
          />
        </Field>
        <Button type="submit" disabled={!!issue}>
          {checked && !dirty ? <Check /> : <Search />}Check connection
        </Button>
      </div>
      {issue && (
        <p className="ct-error" role="alert">
          <CircleAlert size={17} />
          {issue}
        </p>
      )}
      <div className="rb-route">
        <div>
          <MapPin />
          <span>
            {station(first.origin).name}
            <small>Current station · {first.origin}</small>
          </span>
        </div>
        <ArrowRight />
        <div>
          <TrainFront />
          <span>
            {station(first.from).name}
            <small>
              Due {clock(first.due)} ·{' '}
              <b>
                PF {first.platform} → PF {shifted ? plan.trip.departurePlatform : second.pf}
              </b>
              {shifted ? ' · Updated' : ''}
            </small>
          </span>
        </div>
        <ArrowRight />
        <div>
          <MapPin />
          <span>
            {station(second.to).name}
            <small>
              {!dirty && values.cancelled
                ? 'Cancelled'
                : 'Depart ' +
                  clock(second.dep + (overnight ? 1440 : 0) + (dirty ? 0 : values.secondDelay))}{' '}
              · {second.to}
            </small>
          </span>
        </div>
      </div>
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

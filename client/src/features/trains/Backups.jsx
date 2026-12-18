import { useState } from 'react'
import {
  ArrowRight,
  TrainFront,
  Clock3,
  UsersRound,
  Footprints,
  TriangleAlert,
  Check,
  Star,
  CircleAlert,
  CircleCheck,
} from 'lucide-react'
import { Button } from '../../components/shared'
import { duration } from '../../model'
import { clock } from './connection'
const sorts = {
  'Best match': null,
  'Earliest departure': (a, b) => a.dep - b.dep,
  'Earliest arrival': (a, b) => a.arr - b.arr,
  'Shortest walk': (a, b) => a.walk - b.walk,
}
export const tone = {
  Safe: 'green',
  Tight: 'amber',
  'High risk': 'red',
  Uncertain: 'amber',
  Cancelled: 'red',
}
const colors = { Low: 'green', Medium: 'amber', High: 'red' }

function TrainCard({ t, trip, top, choose, chosen }) {
  const late = !t.feasible
  return (
    <article className={'train-card panel ' + (chosen ? 'chosen' : top ? 'ct-top-choice' : '')}>
      <div className="card-main">
        <div className="train-info flex items-center">
          <div className={'train-icon tint-' + t.kind}>
            <TrainFront size={26} />
          </div>
          <div>
            <div className="flex gap-x-3 gap-y-1 items-center flex-wrap">
              <h3>{t.name}</h3>
              {top && (
                <span className="badge ct-top-badge">
                  <Star size={14} fill="currentColor" />
                  Best match
                </span>
              )}
            </div>
            <div className="subtext">
              {t.id} <span>•</span> {t.kind} · ₹{t.fare}
            </div>
          </div>
        </div>
        <div className="journey flex items-start">
          <div>
            <strong>{clock(t.dep)}</strong>
            <span>{trip.from}</span>
          </div>
          <div className="track">
            <span>{duration(t.travel)}</span>
            <div className="track-line">
              <i />
              <b />
            </div>
          </div>
          <div>
            <strong>{clock(t.arr)}</strong>
            <span>{trip.to}</span>
          </div>
        </div>
        <Button
          variant={chosen ? 'selected' : 'primary'}
          className="select-train"
          disabled={late}
          onClick={() => choose(t)}
        >
          {chosen ? (
            <>
              <Check />
              Selected
            </>
          ) : late ? (
            t.reason
          ) : (
            'Select backup'
          )}
        </Button>
      </div>
      <div className="metrics flex items-center flex-wrap">
        <span className={'crowd ' + colors[t.crowd]}>
          <UsersRound />
          {t.crowd} crowd
        </span>
        <span>
          <Clock3 />
          {t.wait} min wait
        </span>
        <span>
          <Footprints />
          PF {trip.platform}
          <ArrowRight className="pf-arrow" />
          PF {t.pf} <b>·</b> {t.walk} min walk
        </span>
        <span className={late ? 'bad' : t.spare < 10 ? 'risk' : 'safe'}>
          {t.spare < 10 ? <CircleAlert /> : <CircleCheck />}
          {late
            ? t.reason
            : (t.status === 'Uncertain' ? 'Verify timing' : t.status) + ' · ' + t.spare + ' min spare'}
        </span>
      </div>
      {t.special && (
        <p className="card-warning">
          <TriangleAlert size={16} />
          Special service with lower track priority. Fog may cause further delays.
        </p>
      )}
    </article>
  )
}
export default function Backups({ plan, trip, choose, chosen }) {
  const [filter, setFilter] = useState('All')
  const [sort, setSort] = useState('Best match')
  const list = plan.options.filter(
    (t) =>
      filter === 'All' ||
      (filter === 'Safe to catch' ? t.feasible && t.status === 'Safe' : t.feasible && t.crowd === 'Low'),
  )
  if (sorts[sort]) list.sort(sorts[sort])
  return (
    <section className="ct-results">
      <div className="ct-tools">
        <h2>
          Later trains <span>{list.length}</span>
        </h2>
        <div className="ct-pills">
          {['All', 'Safe to catch', 'Low crowd'].map((key) => (
            <button type="button" key={key} aria-pressed={filter === key} onClick={() => setFilter(key)}>
              {key}
            </button>
          ))}
        </div>
        <select value={sort} aria-label="Sort trains" onChange={(e) => setSort(e.target.value)}>
          {Object.keys(sorts).map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>
      <p className="ct-list-caption">
        {trip.from} to {trip.to} ·{' '}
        {plan.status === 'Cancelled' ? 'Booked departure cancelled' : 'After ' + clock(plan.departure)} ·
        Demo fares and availability
      </p>
      <div className="grid gap-4">
        {list.map((t) => (
          <TrainCard
            key={t.id}
            {...{ t, trip, choose }}
            top={plan.best?.id === t.id}
            chosen={chosen?.id === t.id}
          />
        ))}
        {!list.length && (
          <div className="panel p-5">
            {plan.options.length ? (
              <>
                <p>No trains match this filter.</p>
                <button className="ct-link" onClick={() => setFilter('All')}>
                  Show all trains
                </button>
              </>
            ) : (
              'No later departures in this demo timetable. Check the station board or ask staff for the next service.'
            )}
          </div>
        )}
      </div>
    </section>
  )
}

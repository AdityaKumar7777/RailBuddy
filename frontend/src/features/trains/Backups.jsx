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
import { clock, stopName, findOut, connections, findIn } from './connection'
export const tone = {
  Safe: 'green',
  Tight: 'amber',
  'High risk': 'red',
  Uncertain: 'amber',
  Cancelled: 'red',
}
const order = {
  'Fog Mode picks': null,
  'Earliest arrival': (a, b) => a.arr - b.arr,
  'Low crowd': (a, b) =>
    ['Low', 'Medium', 'High'].indexOf(a.crowd) - ['Low', 'Medium', 'High'].indexOf(b.crowd),
  'Safest transfer': (a, b) => b.spare - a.spare,
  'Lowest fare': (a, b) => a.fare - b.fare,
  'Shortest walk': (a, b) => a.walk - b.walk,
}
export default function Backups({ plan, trip, choose, chosen, compare }) {
  const [sort, setSort] = useState('Fog Mode picks')
  const service = findOut(trip.final)
  const current = {
    ...service,
    ...plan,
    dep: plan.departure,
    pf: trip.departurePlatform,
    arr: plan.destinationArrival,
    travel:
      plan.destinationArrival == null
        ? service.calls.find((c) => c.code === trip.to).travel
        : plan.destinationArrival - plan.departure,
    booked: true,
    terminus: trip.terminus,
    reason: plan.status === 'Cancelled' ? 'Cancelled' : '',
  }
  const rows = [...plan.options]
  rows.splice(plan.best ? 1 : 0, 0, current)
  const count = connections(findIn(trip.incoming), trip.date).filter((t) =>
    t.calls.some((c) => c.code === trip.to),
  ).length
  if (order[sort])
    rows.sort(
      (a, b) =>
        Number(!a.feasible) - Number(!b.feasible) ||
        Number(!!a.reason) - Number(!!b.reason) ||
        order[sort](a, b),
    )
  return (
    <section className="fog-results">
      <h2>
        Connecting trains from {stopName(trip.from)} ({trip.from}) to {stopName(trip.to)} ({trip.to})
      </h2>
      <div className="fog-sort">
        <span>Sort by</span>
        {Object.keys(order).map((label, i) => (
          <button key={label} aria-pressed={label === sort} onClick={() => setSort(label)}>
            {i === 0 && <Star size={14} fill="currentColor" />}
            {label}
          </button>
        ))}
        <button onClick={compare}>Compare trains ({count})</button>
      </div>
      <p className="fog-caption">Your connection and later departures · Demo timetable · Times in IST</p>
      {rows.map((t, i) => {
        const top = plan.best?.id === t.id
        const saved = chosen?.id === t.id
        const cancelled = t.reason === 'Cancelled'
        const state = t.reason || t.status

        const color = t.reason ? 'red' : tone[state]
        return (
          <article
            className={'panel fog-option ' + (top ? 'fog-top ' : '') + (saved ? 'fog-saved' : '')}
            key={t.id}
          >
            <div className="fog-grid">
              <div>
                <b className="fog-rank">
                  #{i + 1} ·{' '}
                  {top
                    ? 'Best backup'
                    : t.booked
                      ? 'Your connection'
                      : t.special
                        ? 'Special service'
                        : 'Alternative'}
                </b>
                <h3>
                  <TrainFront size={17} />
                  {t.name} ({t.id})
                </h3>
                <p>
                  {t.kind} · ₹{t.fare}
                </p>
              </div>
              <div className="fog-times">
                <div>
                  <strong>{clock(t.dep)}</strong>
                  <p>{trip.from}</p>
                </div>
                <span>
                  {duration(t.travel || service.travel)}
                  <ArrowRight size={15} />
                </span>
                <div>
                  <strong>{cancelled ? '—' : clock(t.arr)}</strong>
                  <p>{trip.to}</p>
                </div>
              </div>
              <div className={'fog-state fog-' + color}>
                <strong>
                  {t.reason || t.status !== 'Safe' ? (
                    <CircleAlert size={16} />
                  ) : (
                    <CircleCheck size={16} />
                  )}
                  {state}
                </strong>
                <p>
                  {cancelled
                    ? 'Check other trains'
                    : t.spare < 0
                      ? Math.abs(t.spare) + ' min short'
                      : t.spare + ' min spare'}
                  {t.status === 'Uncertain' ? ' · Verify at station' : ''}
                </p>
              </div>
              {t.booked ? (
                <button className="fog-compare" onClick={compare}>
                  Change train
                </button>
              ) : (
                <Button
                  className="fog-submit"
                  disabled={!t.feasible}
                  variant={saved ? 'selected' : 'primary'}
                  onClick={() => choose(t)}
                >
                  {saved ? (
                    <>
                      <Check />
                      Saved
                    </>
                  ) : (
                    t.reason || 'Select backup'
                  )}
                </Button>
              )}
            </div>
            <div className="fog-tags">
              <span>
                <Clock3 />
                {t.terminus === trip.to ? 'Ends at ' : 'Continues to '}
                {stopName(t.terminus)}
              </span>
              <span>
                <UsersRound />
                {t.crowd} crowd
              </span>
              <span>
                <Footprints />
                PF {trip.platform} → PF {t.pf} · {t.walk} min walk · {t.via}
              </span>
              {t.special && (
                <span>
                  <TriangleAlert />
                  Lower priority in fog
                </span>
              )}
            </div>
          </article>
        )
      })}
    </section>
  )
}

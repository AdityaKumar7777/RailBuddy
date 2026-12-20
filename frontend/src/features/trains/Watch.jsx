import { useEffect, useRef, useState } from 'react'
import { BellRing } from 'lucide-react'
import { useLocal, useNow } from '../../components/shared'
import { advance, createWatch, snapshot, validWatch } from './monitor'
import { example } from './connection'

const local =
  ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname) && !import.meta.env.VITE_DOWNLOAD_PAGE
const request = async (body) => {
  const r = await fetch(
    '/api/fog',
    body
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(4000),
        }
      : { signal: AbortSignal.timeout(4000) },
  )
  if (!r.ok) throw new Error('Local monitor unavailable')
  return r.json()
}
export function dispatchIncident(disruption) {
  try {
    const installation = localStorage.getItem('rail-device')
    if (local && installation)
      request({ action: 'ops', disruption, id: installation, installation }).catch(() => {})
  } catch {
    /* in-memory simulation */
  }
}
function device() {
  if (!local) return ''
  const id = crypto.randomUUID()
  try {
    const key = 'rail-device'
    if (!localStorage.getItem(key)) localStorage.setItem(key, id)
    return localStorage.getItem(key)
  } catch {
    return id
  }
}
async function subscribe() {
  if (!('PushManager' in window) || !('Notification' in window) || !navigator.serviceWorker)
    throw Error()
  if ((await Notification.requestPermission()) !== 'granted') throw Error()
  const { key } = await request()
  const worker = await navigator.serviceWorker.register(import.meta.env.DEV ? './push.js' : './sw.js')
  await navigator.serviceWorker.ready
  const sub = await worker.pushManager.getSubscription()
  if (sub) await sub.unsubscribe()
  return (
    await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })
  ).toJSON()
}

export function useWatch(ops) {
  const now = useNow()
  const [installation] = useState(device)
  const [id] = useLocal('fog-id', local ? crypto.randomUUID() : '')
  const [stored, save] = useLocal('fog-watch', null)
  const [initial] = useState(() => createWatch(example(ops.simulated ? '12002' : '11072')))
  const watch = validWatch(stored, now) ? stored : initial
  const [state, remember] = useLocal('fog-log', {})
  const [delivery, setDelivery] = useState('')
  const [push, setPush] = useState(false)
  const [subscription, updateSub] = useState(undefined)
  const [problem, setProblem] = useState('')
  const enabled = watch.enabled
  const session = useRef(0)
  const disruption = ops.simulated || 0
  const live = snapshot(watch, now, disruption)
  const [serverEvents, received] = useState([])
  useEffect(() => {
    if (!stored || watch === initial) save(initial)
  }, [stored, initial, watch, save])
  useEffect(() => {
    if (!enabled) return
    remember((old) => {
      const next = advance(watch, old, now, disruption)
      return JSON.stringify(old) === JSON.stringify(next) ? old : next
    })
  }, [watch, now, enabled, disruption])
  useEffect(() => {
    if (!local) return
    let disposed = false,
      busy = false,
      connected = false
    const post = async () => {
      if (busy || disposed) return
      busy = true
      try {
        const r = await request({
          id,
          installation,
          action: enabled ? (connected ? 'read' : 'watch') : 'stop',
          watch,
          disruption,
          subscription,
        })
        if (!disposed) {
          connected = true
          setDelivery(enabled ? 'Server monitoring' : '')
          if (subscription && !r.push) {
            setProblem('Push delivery failed. Check your connection and enable browser push again.')
            updateSub(undefined)
          }
          setPush(!!r.push)
          received(r.events || [])
        }
      } catch {
        connected = false
        if (!disposed) {
          setDelivery(enabled ? 'Server offline' : 'Stop pending · reconnect')
          setPush(false)
        }
      } finally {
        busy = false
      }
    }
    const timer = setTimeout(post, enabled ? 140 : 0)
    const refresh = setInterval(() => {
      if (enabled || !connected) post()
    }, 2000)
    return () => {
      disposed = true
      clearTimeout(timer)
      clearInterval(refresh)
    }
  }, [watch, id, enabled, installation, subscription, disruption])
  async function enablePush() {
    const attempt = ++session.current
    setProblem('')
    try {
      const sub = await subscribe()
      if (attempt === session.current) updateSub(sub)
    } catch {
      setProblem(
        'Push unavailable. Allow notifications in a supported browser. Your in-app inbox still works.',
      )
    }
  }
  function toggle() {
    if (enabled) {
      session.current++
      updateSub(null)
      received([])
      remember({})
      setProblem('')
      setPush(false)
    }
    save({ ...watch, enabled: !enabled })
  }
  function change(trip) {
    const same = trip.incoming === watch.trip.incoming && trip.date === watch.trip.date
    if (!same) {
      save(createWatch(trip, Date.now(), enabled))
      return
    }
    if (trip.final !== watch.trip.final) {
      save({
        ...watch,
        trip,
        pick: null,
        values: {
          ...live.values,
          age: Math.min(240, live.values.age),
          cancelled: false,
          secondDelay: 0,
          changed: false,
          backupIssue: live.values.backupIssue,
        },
        at: Date.now(),
        replayAt: 0,
      })
    } else save({ ...watch, trip, pick: trip.to === watch.trip.to ? watch.pick : null })
  }
  function adjust(values) {
    save({ ...watch, values, at: Date.now(), replayAt: 0 })
  }
  function run() {
    const start = Date.now()
    save({ ...createWatch(example('11072', watch.trip.date), start, true), replayAt: start })
    remember({})
    received([])
  }
  function reset() {
    save(createWatch(watch.trip, Date.now(), watch.enabled))
  }
  const combined = [...(state.events || []), ...serverEvents]
    .filter((e) => e.at >= watch.replayAt)
    .sort((a, b) => b.at - a.at)
  const events = enabled
    ? combined
        .filter(
          (e, i) => !combined.slice(0, i).some((f) => e.key === f.key && Math.abs(e.at - f.at) < 5000),
        )
        .slice(0, 15)
    : []
  const identity = [watch.trip.incoming, watch.trip.final, watch.trip.to, watch.trip.date].join('-')
  const recent =
    events[0]?.key.startsWith(identity + '/') && now - events[0].at < 12000 ? events[0] : null
  const mode = enabled
    ? local
      ? delivery || 'Connecting…'
      : 'In-app only'
    : delivery.startsWith('Stop pending')
      ? delivery
      : 'Alerts off'
  return {
    ...live,
    disruption,
    watch,
    change,
    adjust,
    reset,
    run,
    toggle,
    events,
    recent,
    mode,
    local,
    push,
    enablePush,
    problem,
    select: (pick) => save({ ...watch, pick }),
  }
}
export function InAppAlert({ guard }) {
  const event = guard.recent
  if (!event) return null
  return (
    <a className="rb-alert" role="status" href="#trains">
      <BellRing size={18} />
      <span>
        <strong>{event.reason} · </strong>
        {event.text}
      </span>
    </a>
  )
}

import { useEffect, useRef, useState } from 'react'
import {
  CheckCircle2,
  Pause,
  Play,
  TrainFront,
  RotateCcw,
  Lock,
  WifiOff,
  HardDrive,
  Clock3,
  FastForward,
} from 'lucide-react'
import { countdown, duration } from '../../model'
import {
  PageHeading,
  Modal,
  Button,
  Switch,
  Pick,
  useNow,
  useLocal,
  Notice,
} from '../../components/shared'
import FilmScene from './FilmScene'

const films = [
  ['Above the Valley', 'Adventure', 14],
  ['The Quiet Shore', 'Documentary', 32],
  ['City at Dusk', 'Drama', 52],
  ['Beyond the Pines', 'Mystery', 98],
  ['Cosmic Drift', 'Sci-fi', 22],
  ['Golden Tides', 'Travel', 118],
].map(([title, genre, minutes], id) => ({ id, title, genre, minutes }))
function Player({ film, deadline, close, alert }) {
  const [playing, setPlaying] = useState(true)
  const [seconds, setSeconds] = useState(0)
  const limit = film.minutes * 60
  const start = useRef(performance.now())
  const left = (deadline - Date.now()) / 1000
  useEffect(() => {
    if (!playing) return
    let frame,
      last = 0
    function advance(ms) {
      if (ms - last >= 50) {
        last = ms
        const t = (ms - start.current) / 1000
        setSeconds(Math.min(limit, t))
        if (t >= limit) {
          setPlaying(false)
          return
        }
      }
      frame = requestAnimationFrame(advance)
    }
    frame = requestAnimationFrame(advance)
    return () => cancelAnimationFrame(frame)
  }, [playing, limit])
  function seek(value) {
    const target = Math.min(limit, Math.max(0, value))
    start.current = performance.now() - target * 1000
    setSeconds(target)
  }
  function toggle() {
    if (!playing) seek(seconds >= limit ? 0 : seconds)
    setPlaying(!playing)
  }
  return (
    <Modal title={film.title} close={close} wide dark>
      {alert && (
        <div role="alert" className="rounded-lg p-3 amber mb-2 text-sm">
          <strong>{alert.reason} · </strong>
          {alert.text}{' '}
          <button
            className="underline font-bold"
            onClick={() => {
              close()
              location.hash = 'trains'
            }}
          >
            View connection
          </button>
        </div>
      )}
      <div className={'player-timer ' + (left <= 900 ? 'urgent' : '')}>
        <TrainFront size={19} />
        {left <= 0 ? 'Time to check your train' : left <= 900 ? 'Boarding soon' : 'Time left'}
        <strong className="ml-auto tabular-nums">{countdown(left)}</strong>
      </div>
      <button
        type="button"
        className="block w-full relative"
        onClick={toggle}
        aria-label={playing ? 'Pause scene' : 'Play scene'}
      >
        <FilmScene id={film.id} seconds={seconds} playing />
        {!playing && <Play className="big-play" fill="white" />}
      </button>
      <input
        type="range"
        className="w-full accent-sky-400"
        aria-label="Seek"
        value={seconds}
        min={0}
        max={limit}
        onChange={(e) => seek(+e.target.value)}
      />
      <div className="flex items-center gap-1 mt-1 flex-wrap">
        <button className="icon-button" onClick={toggle} aria-label={playing ? 'Pause' : 'Play'}>
          {playing ? <Pause /> : <Play />}
        </button>
        <button
          className="icon-button"
          onClick={() => seek(seconds - 10)}
          aria-label="Rewind 10 seconds"
        >
          <RotateCcw size={20} />
        </button>
        <button
          className="icon-button"
          onClick={() => seek(seconds + 10)}
          aria-label="Forward 10 seconds"
        >
          <FastForward size={20} />
        </button>
        <span className="text-xs tabular-nums ml-auto">
          {countdown(Math.floor(seconds))} / {countdown(limit)}
        </span>
      </div>
      <p className="text-xs text-slate-300 mt-2">Simulated offline playback · Original silent scenes</p>
    </Modal>
  )
}

export default function Video({ guard }) {
  const now = useNow()
  const offline = () => !navigator.onLine
  const [disconnected, setDisconnected] = useState(offline)
  const [simulate, setSimulate] = useState(false)
  const [member, setMember] = useLocal('prime', true)
  const [pass, setPass] = useLocal('pass', 0)
  const [film, setFilm] = useState(null)
  const [range, setRange] = useState('auto')
  const [deadline, setDeadline] = useLocal('reminder', null)
  const { watch, selected, plan } = guard
  const windowKey = [
    watch.at,
    plan.trip.final,
    selected?.id,
    plan.departure,
    plan.delay,
    watch.pick,
  ].join('-')
  const minutes = selected ? Math.max(0, selected.wait - selected.walk) : Math.max(0, plan.delay)
  useEffect(() => {
    if (deadline?.key !== windowKey) setDeadline({ key: windowKey, at: Date.now() + minutes * 60000 })
  }, [windowKey, deadline, setDeadline, minutes])
  useEffect(() => {
    function update() {
      setDisconnected(offline())
    }
    window.addEventListener('offline', update)
    window.addEventListener('online', update)
    return () => {
      window.removeEventListener('offline', update)
      window.removeEventListener('online', update)
    }
  }, [])
  const remaining = Math.max(0, Math.ceil(((deadline?.at || now) - Date.now()) / 60000))
  const match = range === 'auto' ? remaining : +range
  const allowed = pass > now || member
  const net = disconnected || simulate
  const NetIcon = net ? WifiOff : HardDrive
  const catalog = films
    .filter((f) => !Number(range) || f.minutes <= match)
    .sort((a, b) => Number(b.minutes <= match) - Number(a.minutes <= match))
  function unlock() {
    setPass(Date.now() + 10800000)
  }
  return (
    <div className="wrap videos">
      <PageHeading
        title="Offline Prime Video"
        description="Watch during your wait with a reminder before your train arrives."
      />
      <div className="cache-banner flex items-center justify-between flex-wrap gap-3">
        <div className="flex gap-3 items-center">
          <NetIcon size={24} />
          <div>
            <strong>Station cache connected</strong>
            <p className="text-sm">
              {net ? 'Offline mode · Playing from this device' : 'No internet required'}
            </p>
          </div>
        </div>
        <Switch checked={simulate} onChange={setSimulate}>
          Simulate no internet
        </Switch>
      </div>
      <div className="video-filters flex items-center justify-between flex-wrap gap-4 py-5">
        <Pick
          label="Match my delay"
          value={range}
          icon={Clock3}
          onChange={(e) => setRange(e.target.value)}
        >
          <option value="auto">My wait · {remaining} min</option>
          <option value="30">Under 30 minutes</option>
          <option value="60">Under 1 hour</option>
          <option value="120">Under 2 hours</option>
          <option value="all">All durations</option>
        </Pick>
        <Switch checked={member} onChange={setMember}>
          Prime member {member ? '· Free access' : ''}
        </Switch>
      </div>
      {!member &&
        (allowed ? (
          <Notice className="mb-5">
            3-hour pass active · {countdown((pass - now) / 1000)} remaining
          </Notice>
        ) : (
          <div className="panel p-5 flex items-center justify-between flex-wrap gap-3 mb-5">
            <div>
              <h3>3-hour delay pass</h3>
              <p className="text-sm muted mt-1">
                ₹49 credit toward Prime later. Demo only, no payment taken.
              </p>
            </div>
            <Button onClick={unlock}>Unlock pass · ₹49</Button>
          </div>
        ))}
      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {catalog.map((f) => (
          <button className="panel text-left overflow-hidden film" key={f.id} onClick={() => setFilm(f)}>
            <div className="relative">
              <FilmScene id={f.id} />
              <span className="offline-label">
                <CheckCircle2 size={14} />
                Available offline
              </span>
              <span className="film-play">
                {allowed ? <Play size={18} fill="white" /> : <Lock size={18} />}
              </span>
            </div>
            <div className="flex justify-between items-center gap-2 p-4">
              <div>
                <h3>{f.title}</h3>
                <div className="subtext">
                  {f.genre} · {duration(f.minutes)}
                </div>
              </div>
              {f.minutes <= match && (
                <span className="badge green">{range === 'auto' ? 'Fits your wait' : 'Matches'}</span>
              )}
            </div>
          </button>
        ))}
      </div>
      {film &&
        (allowed ? (
          <Player alert={guard.recent} film={film} deadline={deadline.at} close={() => setFilm(null)} />
        ) : (
          <Modal title="Unlock offline playback" close={() => setFilm(null)}>
            <p className="muted mb-4">
              Watch {film.title} and the entire station catalog for 3 hours. This demo does not charge
              you.
            </p>
            <Button className="w-full" onClick={unlock}>
              Unlock pass · ₹49
            </Button>
          </Modal>
        ))}
    </div>
  )
}

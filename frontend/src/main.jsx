import { clearAccess, localProfile, cloud, backend } from './services/backend'
import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  TrainFront,
  Luggage,
  ShoppingBasket,
  CirclePlay,
  UserRound,
  ShieldCheck,
  LogOut,
  CloudFog,
  TimerReset,
  RotateCcw,
} from 'lucide-react'
import { useLocal, PassengerScope, Button } from './components/shared'
import { useWatch, InAppAlert, dispatchIncident } from './features/trains/Watch'
import Trains from './features/trains/Trains'
import Lockers from './features/lockers/Lockers'
import Essentials from './features/essentials/Essentials'
import Video from './features/video/Video'
import Admin from './features/admin/Admin'
import Login, { Wordmark } from './features/login/Login'
import { accounts, permittedPage } from './features/login/accounts'
import '@fontsource-variable/inter'
import './styles/styles.css'
import './styles/login.css'

const tabs = [
  ['trains', 'Catch Next Train', TrainFront],
  ['lockers', 'Luggage Locker', Luggage],
  ['essentials', 'Quick Essentials', ShoppingBasket],
  ['videos', 'Offline Videos', CirclePlay],
]
const readPage = () => location.hash.slice(1)
const freshOps = () => ({ start: Date.now(), log: [], simulated: 0 })
function AdminDemo({ exit }) {
  const [ops, setOps] = useState(freshOps)
  const reset = () => setOps(freshOps())
  useEffect(() => {
    const previous = document.title
    document.title = 'Admin Demo | RailBuddy'
    window.scrollTo(0, 0)
    return () => { document.title = previous }
  }, [])
  return <>
    <header className="text-white">
      <div className="wrap topbar flex justify-between items-center">
        <div className="brand flex items-center"><Wordmark /></div>
        <div className="portal-actions flex items-center">
          <button type="button" onClick={exit}><LogOut size={17}/> Exit demo</button>
        </div>
      </div>
      <div className="subnav">
        <div className="wrap ops-bar flex justify-between items-center gap-3">
          <div className="font-semibold">Admin Demo · Sample data</div>
          {ops.simulated ? (
            <Button variant="outline" onClick={reset}><RotateCcw/> Reset demo</Button>
          ) : (
            <Button onClick={() => setOps({...ops, simulated: Date.now()})}>
              <TimerReset/> Simulate train delay (+3 hrs)
            </Button>
          )}
        </div>
      </div>
    </header>
    <main><Admin {...{ops, setOps, reset}} /></main>
  </>
}

function App() {
  const [demo, setDemo] = useState(false)
  const [role, setRole] = useState(null)
  const [created, setCreated] = useState(false)
  useEffect(() => {
    if (!created) return
    const timer = setTimeout(() => setCreated(false), 4500)
    return () => clearTimeout(timer)
  }, [created])
  const [profile, setProfile] = useState(null)
  const [choice, setChoice] = useState(readPage() === 'admin' ? 'admin' : 'passenger')
  const [page, setPage] = useState(readPage)
  const view = permittedPage(role, page)
  const admin = role === 'admin'

  function signIn(next, passenger = null, created = false) {
    localProfile(passenger?.id)
    setCreated(created)
    setProfile(passenger)
    setChoice(next)
    setRole(next)
    setPage(accounts[next].home)
  }

  function signOut() {
    setProfile(null)
    clearAccess()
    setRole(null)
    setPage('login')
  }
  useEffect(() => {
    const change = () => {
      setDemo(false)
      const next = readPage()
      if (next === 'login') {
        clearAccess()
        setRole(null)
        setProfile(null)
      }
      if (next === 'signup') setChoice('passenger')
      setPage(next)
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', change)
    return () => window.removeEventListener('hashchange', change)
  }, [])
  useEffect(() => {
    if (readPage() !== view) {
      history.replaceState(null, '', '#' + view)
    }
    window.scrollTo(0, 0)
    if (role === 'passenger') {
      document
        .querySelector('.tabs [aria-current]')
        ?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    }
    const name =
      view === 'signup'
        ? 'Sign up'
        : !role
          ? 'Sign in'
          : admin
            ? 'Admin Ops'
            : tabs.find((t) => t[0] === view)[1]
    document.title = name + ' | RailBuddy'
  }, [admin, role, view, page])

  if (!role) {
    if (demo) return <AdminDemo exit={() => setDemo(false)} />
    return <Login onDemo={() => { setChoice('admin'); setDemo(true) }} key={view} initialRole={choice} signup={view === 'signup'} onLogin={signIn} />
  }
  return (
    <PassengerScope.Provider value={profile?.id ?? ''}>
      {created && (
        <div className="toast" role="status">
          Passenger account created. You’re signed in.
        </div>
      )}
      <Portal key={profile?.id ?? role} {...{ view, role, profile, signOut }} />
    </PassengerScope.Provider>
  )
}

function Portal({ view, role, profile, signOut }) {
  const admin = role === 'admin'

  const [ops, setOps] = useLocal('operations', freshOps())
  useEffect(() => {
    // Refresh expired demo shifts. Long-lived locker and order records are independent.
    if (Date.now() - ops.start > 4 * 3600000) setOps(freshOps())
  }, [ops.start, setOps])
  const [cart, setCart] = useLocal('cart', {})
  const cartCount = Object.values(cart).reduce((a, b) => a + b, 0)

  useEffect(() => {
    function changed(e) {
      if (e.key === 'rail-operations' && e.newValue) setOps(JSON.parse(e.newValue))
    }
    window.addEventListener('storage', changed)
    return () => window.removeEventListener('storage', changed)
  }, [setOps])
  function simulate() {
    const at = Date.now()
    setOps({ ...ops, simulated: at })
    dispatchIncident(at)
    if (cloud)
      backend('/admin/incident', 'POST', { on: true }).catch(() =>
        alert('Server incident failed. Only the local simulation changed.'),
      )
  }
  function reset() {
    setOps(freshOps())
    dispatchIncident(0)
    if (cloud)
      backend('/admin/incident', 'POST', { on: false }).catch(() =>
        alert('Server reset failed. Retry in Admin Ops.'),
      )
  }
  return (
    <>
      <header className="text-white">
        <div className="wrap topbar flex justify-between items-center">
          <a
            className="brand flex items-center"
            href={'#' + accounts[role].home}
            aria-label="RailBuddy home"
          >
            <Wordmark />
            <span className="fog">
              <CloudFog size={17} />
              Fog Mode
            </span>
          </a>
          <div className="portal-actions flex items-center">
            <span>
              {admin ? <ShieldCheck size={17} /> : <UserRound size={17} />}
              {admin ? (
                'Admin Ops'
              ) : profile ? (
                <strong className="profile-name">{profile.name}</strong>
              ) : (
                'Passenger'
              )}
            </span>
            <button onClick={signOut}>
              <LogOut size={17} />
              Sign out
            </button>
          </div>
        </div>
        <div className="subnav">
          {admin ? (
            <div className="wrap ops-bar flex justify-between items-center gap-3">
              <div className="font-semibold">24-Hour Prime SLA Rescue</div>
              {ops.simulated ? (
                <Button variant="outline" onClick={reset}>
                  <RotateCcw />
                  Reset demo
                </Button>
              ) : (
                <Button onClick={simulate}>
                  <TimerReset />
                  Simulate train delay (+3 hrs)
                </Button>
              )}
            </div>
          ) : (
            <nav className="wrap flex tabs" aria-label="Passenger services">
              {tabs.map(([id, name, Icon]) => (
                <a key={id} href={'#' + id} aria-current={view === id ? 'page' : undefined}>
                  <Icon />
                  {name}
                  {id === 'essentials' && cartCount > 0 && (
                    <span className="cart-count">{cartCount}</span>
                  )}
                </a>
              ))}
            </nav>
          )}
        </div>
      </header>
      <main>
        {!admin && <Passenger {...{ view, ops, cart, setCart }} />}
        {admin && <Admin {...{ ops, setOps, reset }} />}
      </main>
      <footer className="wrap">
        <CloudFog size={17} /> RailBuddy <span>•</span> Fog Mode <span>•</span> {view === 'trains' ? 'Times in IST' : 'Demo data'}
      </footer>
    </>
  )
}
function Passenger({ view, ops, cart, setCart }) {
  const guard = useWatch(ops)
  const { trip } = guard.plan
  return (
    <>
      {view !== 'trains' && <InAppAlert guard={guard} />}
      {view === 'trains' && <Trains guard={guard} />}
      {view === 'lockers' && <Lockers trip={trip} />}
      {view === 'essentials' && <Essentials {...{ trip, cart, setCart }} />}
      {view === 'videos' && <Video guard={guard} />}
    </>
  )
}
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// The packaged single-file edition also works directly from disk, without a worker.
if (import.meta.env.PROD && 'serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('./sw.js').catch(() => console.warn('Offline reload unavailable.'))
}

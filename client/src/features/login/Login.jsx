import { useState } from 'react'
import {
  CircleHelp,
  UserRound,
  ShieldCheck,
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  CirclePlay,
  CircleAlert,
  Download,
  MonitorSmartphone,
} from 'lucide-react'
import { Modal } from '../../components/shared'
import { accounts, matchesAccount } from './accounts'
import { registerPassenger, findPassenger } from './passengers'

export function Wordmark() {
  return (
    <span className="rb-logo">
      <span className="rb-icon" aria-hidden="true" />
      <span>
        Rail<b>Buddy</b>
      </span>
    </span>
  )
}

const options = [
  ['passenger', UserRound],
  ['admin', ShieldCheck],
]
const emptyForm = { name: '', email: '', password: '', confirm: '' }

function AuthField({ id, label, type = 'text', icon: Icon, aside, ...props }) {
  const [visible, setVisible] = useState(false)
  const isPassword = type === 'password'
  const inputId = 'login-' + id
  return (
    <div className="login-field">
      <div className="flex items-center justify-between gap-1">
        <label htmlFor={inputId}>{label}</label>
        {aside}
      </div>
      <div className="login-input">
        <Icon size={19} aria-hidden="true" />
        <input
          type={isPassword && visible ? 'text' : type}
          id={inputId}
          name={id}
          autoComplete="off"
          required
          spellCheck={false}
          {...props}
        />
        {isPassword && (
          <button
            className="password-toggle"
            aria-label={
              (visible ? 'Hide' : 'Show') + (id === 'confirm' ? ' confirmation password' : ' password')
            }
            type="button"
            onClick={() => setVisible(!visible)}
          >
            {visible ? <EyeOff size={19} /> : <Eye size={19} />}
          </button>
        )}
      </div>
    </div>
  )
}

export default function Login({ onLogin, initialRole, signup }) {
  const [role, setRole] = useState(signup ? 'passenger' : initialRole)
  const [form, setForm] = useState(emptyForm)
  const [error, setError] = useState('')
  const [dialog, setDialog] = useState('')
  const [busy, setBusy] = useState(false)
  const [draft, setDraft] = useState(0)
  const active = accounts[role]
  const passenger = role === 'passenger'

  function resetFields(next) {
    setDraft((v) => v + 1)
    setForm(next)
    setError('')
  }
  function choose(next) {
    if (next === role) return
    setRole(next)
    resetFields(emptyForm)
  }
  function fillDemo() {
    resetFields({ ...emptyForm, email: active.email, password: active.password })
    setDialog('')
  }
  function change(event) {
    setForm({ ...form, [event.target.name]: event.target.value })
    setError('')
  }
  async function submit(event) {
    event.preventDefault()
    if (busy) return
    const element = event.currentTarget
    const { email, password } = form
    if (!signup && (!email.trim() || !password)) return setError('Enter both your email and password.')
    setError('')
    setBusy(true)
    try {
      if (signup) {
        const profile = await registerPassenger(form)
        if (element.isConnected) onLogin('passenger', profile, true)
      } else if (matchesAccount(role, email, password)) {
        onLogin(role)
      } else if (passenger) {
        const profile = await findPassenger(email, password)
        if (!profile) return setError('Check your email and password, or try the passenger demo.')
        if (element.isConnected) onLogin('passenger', profile)
      } else {
        setError('Use the admin demo credentials to sign in.')
      }
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="login-screen">
      <div className="login-scenery" aria-hidden="true" />
      <div className="login-top">
        <div className="login-nav flex items-center justify-between">
          <Wordmark />
          <div className="support-links flex items-center gap-6">
            {import.meta.env.VITE_DOWNLOAD_PAGE && (
              <a
                className="login-support"
                href={import.meta.env.VITE_DOWNLOAD_PAGE}
                aria-label="Get project"
              >
                <Download size={18} />
                <span>Get project</span>
              </a>
            )}
            <button
              className="login-support"
              type="button"
              aria-label="Help"
              onClick={() => setDialog('help')}
            >
              <CircleHelp size={19} />
              <span>Help</span>
            </button>
          </div>
        </div>
      </div>
      <div className="login-layout">
        <div className="login-copy">
          <h1>
            {signup ? (
              <>
                Your next trip
                <br />
                starts <span>here.</span>
              </>
            ) : passenger ? (
              <>
                Your journey,
                <br />
                right on <span>track.</span>
              </>
            ) : (
              <>
                Keep deliveries
                <br />
                on <span>track.</span>
              </>
            )}
          </h1>
          <p>
            {signup
              ? 'Keep your train plans, locker bookings and platform orders together in one passenger account.'
              : passenger
                ? 'Get an early warning when your connection is at risk and find another way home.'
                : 'Monitor shipments and reroute delayed parcels before the 24-hour deadline.'}
          </p>
        </div>
        <section className={'login-card' + (signup ? ' signup-card' : '')} aria-labelledby="welcome">
          <h2 id="welcome">{signup ? 'Create your account' : 'Welcome back'}</h2>
          <p className="login-intro">
            {signup ? (
              <>
                Already have an account? <a href="#login">Sign in</a>
              </>
            ) : passenger ? (
              <>
                New to RailBuddy? <a href="#signup">Sign up</a>
              </>
            ) : (
              'Sign in to your RailBuddy admin account.'
            )}
          </p>
          {!signup && (
            <div className="account-switch" role="group" aria-label="Sign in as">
              {options.map(([key, Icon]) => (
                <button
                  key={key}
                  type="button"
                  disabled={busy}
                  onClick={() => choose(key)}
                  aria-pressed={role === key}
                >
                  <Icon size={20} aria-hidden="true" />
                  {accounts[key].label}
                </button>
              ))}
            </div>
          )}
          <form key={draft} onSubmit={submit} noValidate autoComplete="off" aria-busy={busy}>
            {signup && (
              <AuthField
                label="Full name"
                id="name"
                icon={UserRound}
                maxLength={60}
                placeholder="Enter your full name"
                value={form.name}
                onChange={change}
                readOnly={busy}
              />
            )}
            <AuthField
              label="Email address"
              id="email"
              type="email"
              icon={Mail}
              maxLength={254}
              autoCapitalize="none"
              placeholder={passenger ? 'Enter your email' : 'Enter your admin email'}
              value={form.email}
              onChange={change}
              readOnly={busy}
            />
            <AuthField
              label="Password"
              id="password"
              type="password"
              icon={LockKeyhole}
              placeholder={signup ? 'At least 8 characters' : 'Enter your password'}
              value={form.password}
              onChange={change}
              readOnly={busy}
              aside={
                !signup && (
                  <button
                    className="demo-credentials"
                    type="button"
                    disabled={busy}
                    onClick={() => setDialog('details')}
                  >
                    Demo credentials
                  </button>
                )
              }
            />
            {signup && (
              <AuthField
                label="Confirm password"
                id="confirm"
                type="password"
                icon={LockKeyhole}
                placeholder="Re-enter your password"
                value={form.confirm}
                onChange={change}
                readOnly={busy}
              />
            )}
            {signup && (
              <div className="local-note">
                <MonitorSmartphone size={18} aria-hidden="true" />
                <p>
                  This passenger account works only in this browser. Use sample details and a test
                  password.
                </p>
              </div>
            )}
            {error && (
              <div className="login-error" role="alert">
                <CircleAlert size={16} />
                {error}
              </div>
            )}
            <button type="submit" className="login-submit" disabled={busy}>
              {signup
                ? busy
                  ? 'Creating account…'
                  : 'Create account'
                : busy
                  ? 'Signing in…'
                  : 'Sign in'}
            </button>
          </form>
          {!signup && (
            <>
              <div className="login-divider">or</div>
              <button type="button" className="login-try" disabled={busy} onClick={() => onLogin(role)}>
                <CirclePlay size={19} />
                Try {role} demo
              </button>
            </>
          )}
        </section>
      </div>
      {dialog && (
        <Modal
          title={
            dialog === 'help'
              ? signup
                ? 'Sign-up help'
                : 'Sign-in help'
              : active.label + ' demo credentials'
          }
          close={() => setDialog('')}
        >
          <div className="grid gap-4 text-sm leading-relaxed">
            {dialog === 'help' && (
              <>
                <p>
                  <strong>Passenger</strong> opens train search, lockers, essentials and offline videos.
                </p>
                <p>
                  Sign up with a sample name, email and test password to save your trips in this browser.
                  Clearing site data removes local accounts.
                </p>
                <p>
                  <strong>Admin</strong> opens the delivery dashboard and train delay simulator. Only the
                  admin demo account can open it.
                </p>
              </>
            )}
            {signup ? (
              <a className="login-try" href="#login">
                Back to sign in
              </a>
            ) : (
              <>
                <p>Use the sample account below. Please don’t enter a real password.</p>
                <dl className="demo-data">
                  <dt>Email address</dt>
                  <dd>{active.email}</dd>
                  <dt>Password</dt>
                  <dd>{active.password}</dd>
                </dl>
                <button className="login-submit" type="button" onClick={fillDemo}>
                  Fill demo credentials
                </button>
              </>
            )}
          </div>
        </Modal>
      )}
    </main>
  )
}

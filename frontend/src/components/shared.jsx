import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { X, ChevronDown, MapPin, Minus, Plus, Check, CircleCheck, CircleAlert } from 'lucide-react'
import { stations } from '../model'

// New passenger profiles have independent trips, orders and videos. Dispatch is shared.
export const PassengerScope = createContext('')
export function useLocal(key, initial) {
  const profile = useContext(PassengerScope)
  const storageKey = profile && key !== 'operations' ? 'rail-' + profile + '-' + key : 'rail-' + key
  const [value, setValue] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(storageKey)) ?? initial
    } catch {
      return initial
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(value))
    } catch {
      /* Continue in memory if storage is unavailable. */
    }
  }, [storageKey, value])
  return [value, setValue]
}
export function useNow() {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  return now
}
export function Button({ className = '', variant = 'primary', type = 'button', ...props }) {
  return <button {...props} type={type} className={'btn ' + variant + ' ' + className} />
}

export function Modal({ title, children, close, drawer = false, wide = false, dark = false }) {
  const ref = useRef(null)
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    const before = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      dialog.close()
      document.body.style.overflow = before
    }
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby="dialog-title"
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
      className={
        'dialog ' + (drawer ? 'drawer ' : '') + (wide ? 'wide ' : '') + (dark ? 'dark-dialog' : '')
      }
    >
      <div className="dialog-inside">
        <div className="flex items-center justify-between mb-5 gap-3">
          <h2 id="dialog-title">{title}</h2>
          <button className="icon-button" aria-label="Close dialog" onClick={close}>
            <X size={21} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export function Field({ label, icon: Icon, children, extra = '' }) {
  return (
    <label className={'field ' + extra}>
      <span>{label}</span>
      <div className={'input ' + (Icon ? 'with-icon' : '')}>
        {Icon && <Icon className="field-icon" size={19} />}
        {children}
      </div>
    </label>
  )
}
export function Pick({ label, icon, children, extra, ...props }) {
  return (
    <Field label={label} icon={icon} extra={extra}>
      <select {...props}>{children}</select>
      <ChevronDown size={17} className="down-icon" />
    </Field>
  )
}
export function StationField({ label = 'Station', ...props }) {
  return (
    <Pick label={label} icon={MapPin} {...props}>
      {stations.map((s) => (
        <option value={s.code} key={s.code}>
          {s.name} ({s.code})
        </option>
      ))}
    </Pick>
  )
}
export function ContactField() {
  return (
    <Field label="Phone number">
      <input
        name="phone"
        type="tel"
        inputMode="numeric"
        pattern="[0-9]{10}"
        maxLength="10"
        required
        placeholder="10-digit mobile number"
        title="Enter a 10-digit number"
        autoComplete="tel-national"
      />
    </Field>
  )
}
export function Quantity({ label = 'Quantity', count, min = 0, max = 10, onChange }) {
  return (
    <div className="quantity flex items-center justify-between">
      <button
        type="button"
        aria-label={'Decrease ' + label}
        disabled={count <= min}
        onClick={() => onChange(count - 1)}
      >
        <Minus size={17} />
      </button>
      <output aria-label={label}>{count}</output>
      <button
        type="button"
        aria-label={'Increase ' + label}
        disabled={count >= max}
        onClick={() => onChange(count + 1)}
      >
        <Plus size={17} />
      </button>
    </div>
  )
}
export function Switch({ checked, onChange, children }) {
  return (
    <button
      type="button"
      className="flex gap-3 items-center min-h-11 text-sm font-semibold"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
    >
      <span aria-hidden="true" className={'switch ' + (checked ? 'on' : '')} />
      {children}
    </button>
  )
}
export function Notice({ children, tone = 'green', className = '' }) {
  const Icon = tone === 'green' ? CircleCheck : CircleAlert
  return (
    <div role="status" className={'notice ' + tone + ' ' + className}>
      <Icon size={19} />
      <div>{children}</div>
    </div>
  )
}
export function Steps({ steps, active }) {
  return (
    <ol className="steps flex">
      {steps.map((title, i) => (
        <li
          key={title}
          className={i <= active ? 'reached' : ''}
          aria-current={active === i ? 'step' : undefined}
        >
          <span>{i < active ? <Check size={15} /> : i + 1}</span>
          {title}
        </li>
      ))}
    </ol>
  )
}
export function PageHeading({ title, description, children }) {
  return (
    <div className="page-heading flex items-center justify-between gap-4 flex-wrap">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {children}
    </div>
  )
}

import { useState } from 'react'
import { Luggage, Truck, KeyRound, Eye, EyeOff, Check, LockKeyhole, ShieldCheck } from 'lucide-react'
import { station } from '../../model'
import {
  Modal,
  Button,
  Field,
  StationField,
  Quantity,
  ContactField,
  Notice,
  Steps,
  PageHeading,
  useNow,
  useLocal,
} from '../../components/shared'

const modes = [
  ['Temporary storage', 'Keep your bags at the station for 2, 6 or 12 hours.', Luggage],
  ['24-hour home delivery', 'Drop your bags at the station and travel light.', Truck],
]
const displayTime = (ms) =>
  new Date(ms).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
const randomPin = () => 'FOG-' + (1000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 9000))

function Token({ item, reveal = false, action, now }) {
  const [shown, show] = useState(reveal)
  const complete = item.delivery && now >= item.end
  return (
    <div className="token">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3>{item.id}</h3>
        <span className="badge green">
          {item.delivery ? (complete ? 'Delivered' : 'Delivery scheduled') : 'Stored'}
        </span>
      </div>
      <p className="text-sm mt-2">
        {modes[+item.delivery][0]} · {item.bags} {item.bags === 1 ? 'bag' : 'bags'}
      </p>
      <p className="text-sm muted mt-1">
        {item.station} · {item.delivery ? 'Delivery by' : 'Collect by'} {displayTime(item.end)}
      </p>
      {!complete && (
        <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-100 px-4 py-2 my-4">
          <div>
            <p className="muted text-xs">Digital token</p>
            <strong className="tracking-widest text-xl">{shown ? item.pin : 'FOG-••••'}</strong>
          </div>
          <button
            type="button"
            onClick={() => show(!shown)}
            className="icon-button"
            aria-label={(shown ? 'Hide' : 'Reveal') + ' token'}
          >
            {shown ? <EyeOff size={20} /> : <Eye size={20} />}
          </button>
        </div>
      )}
      {action && (
        <Button variant="outline" className="w-full" onClick={action}>
          {item.delivery ? 'Track 24-hour delivery' : 'Unlock & collect'}
        </Button>
      )}
    </div>
  )
}

export default function Lockers({ trip }) {
  const now = useNow()
  const [mode, choose] = useState(0)
  const [bags, change] = useState(1)
  const [hours, setHours] = useState(6)
  const [place, setPlace] = useState(trip.from)
  const [items, setItems] = useLocal('lockers', [])
  const [modal, open] = useState(null)
  const [message, setMessage] = useState('')
  const active = items.filter((i) => !i.delivery || i.end > now)
  const close = () => open(null)
  function book(e) {
    e.preventDefault()
    const created = Date.now()
    let n = 14
    while (active.some((i) => i.id === 'AMZ-LCK-B' + n)) n++
    let pin = randomPin()
    while (active.some((i) => i.pin === pin)) pin = randomPin()
    // Never persist the delivery address or phone in this device-only demo.
    const item = {
      id: 'AMZ-LCK-B' + n,
      station: station(place).name,
      bags,
      delivery: !!mode,
      pin,
      created,
      end: created + (mode ? 24 : hours) * 3600000,
    }
    setItems([item, ...active])
    setMessage('')
    open({ type: 'book', item })
    if (mode)
      for (const name of ['address', 'pincode', 'phone']) e.currentTarget.elements[name].value = ''
  }
  function collect() {
    setItems(active.filter((t) => t.id !== modal.item.id))
    setMessage('Locker ' + modal.item.id + ' unlocked. Luggage collected.')
    close()
  }
  return (
    <div className="wrap">
      <PageHeading
        title="Smart luggage locker"
        description="Store your bags between trains or send them straight home."
      />
      <div className="grid md:grid-cols-2 gap-4 mb-5">
        {modes.map(([name, description, Icon], i) => (
          <label className={'radio-card mode-card ' + (mode === i ? 'checked' : '')} key={name}>
            <span className="train-icon">
              <Icon size={26} />
            </span>
            <div className="flex-1">
              <h3>{name}</h3>
              <p className="text-sm muted mt-1">{description}</p>
            </div>
            <input type="radio" checked={mode === i} onChange={() => choose(i)} name="mode" />
          </label>
        ))}
      </div>
      <div className="grid md:grid-cols-[1.2fr_1fr] gap-5 items-start">
        <form className="panel service-panel grid gap-5" onSubmit={book}>
          <h2>Book a locker</h2>
          <div className="grid sm:grid-cols-[1.5fr_1fr] gap-4">
            <StationField value={place} onChange={(e) => setPlace(e.target.value)} />
            <div>
              <span className="field-label">Number of bags</span>
              <Quantity count={bags} label="bags" onChange={change} min={1} max={6} />
            </div>
          </div>
          {mode === 0 ? (
            <fieldset>
              <legend className="field-label">Storage duration</legend>
              <div className="grid grid-cols-3 gap-3">
                {[2, 6, 12].map((h) => (
                  <button
                    type="button"
                    className="pill"
                    key={h}
                    aria-pressed={hours === h}
                    onClick={() => setHours(h)}
                  >
                    {h} hrs
                  </button>
                ))}
              </div>
            </fieldset>
          ) : (
            <>
              <Field label="Home delivery address">
                <textarea
                  required
                  name="address"
                  minLength={8}
                  rows={2}
                  placeholder="Flat, street, city and state"
                  autoComplete="street-address"
                />
              </Field>
              <div className="grid sm:grid-cols-2 gap-4">
                <Field label="Pincode">
                  <input
                    required
                    name="pincode"
                    autoComplete="postal-code"
                    pattern="[1-9][0-9]{5}"
                    title="Enter a six-digit Indian pincode"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="6-digit pincode"
                  />
                </Field>
                <ContactField />
              </div>
              <p className="muted text-sm">
                Use sample details. This demo discards the address and phone number after booking.
              </p>
            </>
          )}
          <Button type="submit">
            <LockKeyhole />
            Book locker
          </Button>
        </form>
        <section className="panel service-panel">
          <h2 className="flex gap-2 items-center">
            My active tokens <span className="result-count">{active.length}</span>
          </h2>
          {message && <Notice className="mt-5">{message}</Notice>}
          {active.length === 0 && !message && (
            <div className="py-8 text-center grid justify-items-center gap-3">
              <span className="train-icon">
                <KeyRound size={25} />
              </span>
              <h3>No active lockers</h3>
              <p className="muted text-sm">Your locker ID and token will appear here.</p>
            </div>
          )}
          {active.map((item) => (
            <div className="mt-5 pt-5 border-t border-slate-200" key={item.pin}>
              <Token
                item={item}
                now={now}
                action={() => open({ type: item.delivery ? 'track' : 'collect', item })}
              />
            </div>
          ))}
          <p className="flex gap-2 mt-5 text-sm muted items-center">
            <ShieldCheck size={18} />
            Tokens are saved on this device for offline access.
          </p>
        </section>
      </div>
      {modal && (
        <Modal
          close={close}
          title={
            { book: 'Locker booked', track: 'Home delivery', collect: 'Collect luggage' }[modal.type]
          }
        >
          <Token item={modal.item} reveal={modal.type === 'book'} now={now} />
          {modal.type === 'book' && (
            <Notice>
              {modal.item.delivery
                ? 'Drop your bags at the assigned locker for pickup.'
                : 'Use this token to collect your luggage at the station.'}
            </Notice>
          )}
          {modal.type === 'track' && (
            <Steps
              steps={['Scheduled', 'Picked up', 'In transit', 'Delivered']}
              active={
                now >= modal.item.end
                  ? 3
                  : now - modal.item.created > 3600000
                    ? 2
                    : now - modal.item.created > 900000
                      ? 1
                      : 0
              }
            />
          )}
          {modal.type === 'collect' && (
            <p className="muted">
              Open your locker now and mark all bags as collected? This will retire your token.
            </p>
          )}
          <Button className="w-full mt-5" onClick={modal.type === 'collect' ? collect : close}>
            <Check />
            {modal.type === 'collect' ? 'Confirm collection' : 'Done'}
          </Button>
        </Modal>
      )}
    </div>
  )
}

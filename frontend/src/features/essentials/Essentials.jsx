import { useState } from 'react'
import { ShoppingCart, ShoppingBasket, Clock3, PackageCheck, MapPin } from 'lucide-react'
import { station } from '../../model'
import {
  StationField,
  Button,
  Field,
  ContactField,
  Quantity,
  Modal,
  Notice,
  PageHeading,
  Steps,
  useLocal,
  useNow,
} from '../../components/shared'
import ProductArt from './Products'

const categories = ['All', 'Winter & Weather', 'Power & Tech', 'Food & Care', 'Emergency']
const products = [
  ['Warm blanket', 499, 1],
  ['Umbrella', 249, 1],
  ['Spare T-shirt', 299, 1],
  ['Slippers', 199, 1],
  ['Power bank', 999, 2],
  ['Fast charger', 599, 2],
  ['Snack pack', 40, 3],
  ['Water bottle', 20, 3],
  ['Baby food', 159, 3],
  ['Light meal for patients', 119, 3],
  ['First-aid kit', 299, 4],
].map(([name, price, category], id) => ({ id, name, price, category }))
const money = (n) => '₹' + n.toLocaleString('en-IN')
const stepTitles = ['Confirmed', 'Picked up', 'Arriving in 8m', 'Delivered']
const stage = (order, now) => Math.min(3, Math.floor((now - order.at) / 8000))
function Order({ order, now }) {
  const index = stage(order, now)
  return (
    <div className="pt-3">
      <div className="flex justify-between gap-3">
        <strong>{order.id}</strong>
        <span>{money(order.total)}</span>
      </div>
      <p className="text-sm mt-2 muted">
        {order.place} · {order.spot} · {order.landmark}
      </p>
      <Steps steps={stepTitles} active={index} />
      <Notice>
        {
          [
            'Order confirmed. A station runner is preparing your items.',
            'The runner has picked up your order.',
            'Your runner is about 8 minutes away.',
            'Delivered to ' + order.spot + '.',
          ][index]
        }
      </Notice>
      <p className="text-sm muted mt-4">{order.summary}</p>
    </div>
  )
}
export default function Essentials({ trip, cart, setCart }) {
  const [category, select] = useState(0)
  const [drawer, show] = useState('')
  const [orders, setOrders] = useLocal('orders', [])
  const [waiting, setWaiting] = useState(false)
  const [place, setPlace] = useState(trip.from)
  const now = useNow()
  const close = () => show('')
  const selected = products.filter((p) => cart[p.id])
  const total = selected.reduce((sum, p) => sum + p.price * cart[p.id], 0)
  const count = Object.values(cart).reduce((a, b) => a + b, 0)
  const update = (id, n) => setCart({ ...cart, [id]: n })
  const quantity = (p) => (
    <Quantity count={cart[p.id]} label={p.name} onChange={(n) => update(p.id, n)} />
  )
  function order(e) {
    e.preventDefault()
    const data = new FormData(e.target)
    const spot = waiting ? 'Waiting room' : 'Platform ' + data.get('platform')
    const summary = selected.map((p) => cart[p.id] + ' × ' + p.name).join(', ')
    const id = 'AMZ-QCK-' + (orders.length ? Number(orders[0].id.split('-')[2]) + 1 : 902)
    setOrders(
      [
        {
          id,
          place: station(place).name,
          spot,
          landmark: data.get('landmark'),
          summary,
          total,
          at: Date.now(),
        },
        ...orders,
      ].slice(0, 10),
    )
    setCart({})
    show('orders')
  }
  return (
    <div className="wrap shop">
      <PageHeading
        title="Quick essentials"
        description="Get what you need at your platform or waiting room in 10–15 minutes."
      >
        <Button onClick={() => show('cart')}>
          <ShoppingCart />
          Cart ({count}){count > 0 && ' · ' + money(total)}
        </Button>
      </PageHeading>
      {orders.length > 0 && (
        <button
          onClick={() => show('orders')}
          className="panel flex items-center gap-3 p-4 mb-5 w-full text-left"
        >
          <PackageCheck className="safe" />
          <div className="text-sm">
            <strong>
              {orders[0].id} · {stepTitles[stage(orders[0], now)]}
            </strong>
            <p className="muted">
              {orders[0].place} · {orders[0].spot}
            </p>
          </div>
          <span className="ml-auto underline font-medium text-sm">View orders</span>
        </button>
      )}
      <div className="flex gap-3 overflow-x-auto pb-5 no-scrollbar">
        {categories.map((c, i) => (
          <button className="pill" key={c} aria-pressed={i === category} onClick={() => select(i)}>
            {c}
          </button>
        ))}
      </div>
      <div className="catalog grid gap-5 md:grid-cols-2 lg:grid-cols-4">
        {products
          .filter((p) => !category || p.category === category)
          .map((p) => (
            <article className="panel product" key={p.id}>
              <div className={'art-bg bg-type' + p.category}>
                <ProductArt id={p.id} />
              </div>
              <div className="product-detail">
                <h3>{p.name}</h3>
                <span className="inline-flex gap-2 items-center text-sm safe my-2">
                  <Clock3 size={15} />
                  10–15 min to platform
                </span>
                <strong className="block text-xl mb-4">{money(p.price)}</strong>
                {cart[p.id] ? (
                  quantity(p)
                ) : (
                  <Button onClick={() => update(p.id, 1)}>
                    <ShoppingBasket />
                    Add to cart
                  </Button>
                )}
              </div>
            </article>
          ))}
      </div>
      {count > 0 && (
        <div className="shop-bar">
          <span>
            <strong>
              {count} {count === 1 ? 'item' : 'items'}
            </strong>{' '}
            · {money(total)}
          </span>
          <Button onClick={() => show('cart')}>View cart</Button>
        </div>
      )}
      {drawer === 'orders' && (
        <Modal title="Your orders" drawer close={close}>
          <p className="muted text-sm mb-4">Demo delivery updates every 8 seconds.</p>
          <div className="grid gap-6 divide-y divide-slate-200">
            {orders.map((o) => (
              <Order key={o.id} order={o} now={now} />
            ))}
          </div>
        </Modal>
      )}
      {drawer === 'cart' && (
        <Modal title="Your cart" drawer close={close}>
          {count === 0 ? (
            <div className="grid gap-4">
              <p className="muted">Your cart is empty.</p>
              <Button onClick={close}>Browse essentials</Button>
            </div>
          ) : (
            <>
              {selected.map((p) => (
                <div key={p.id} className="flex items-center justify-between pb-4 gap-3">
                  <span>
                    <strong>{p.name}</strong>
                    <small className="block muted mt-1">{money(p.price * cart[p.id])}</small>
                  </span>
                  {quantity(p)}
                </div>
              ))}
              <div className="border-y border-slate-200 py-4 mb-6 flex justify-between">
                <strong>Subtotal</strong>
                <strong>{money(total)}</strong>
              </div>
              <form className="grid gap-4" onSubmit={order}>
                <h3>Station delivery</h3>
                <StationField value={place} onChange={(e) => setPlace(e.target.value)} />
                <div className="grid grid-cols-2 gap-2">
                  {['Platform', 'Waiting room'].map((title, i) => (
                    <button
                      key={title}
                      type="button"
                      className="pill px-1"
                      aria-pressed={waiting === !!i}
                      onClick={() => setWaiting(!!i)}
                    >
                      {title}
                    </button>
                  ))}
                </div>
                {!waiting && (
                  <Field label="Platform number">
                    <input
                      type="number"
                      name="platform"
                      required
                      min={1}
                      max={30}
                      defaultValue={trip.platform}
                      placeholder="e.g. 4"
                    />
                  </Field>
                )}
                <Field label="Nearest pillar or landmark" icon={MapPin}>
                  <input
                    name="landmark"
                    required
                    maxLength={60}
                    pattern=".*\S.*"
                    placeholder="e.g. Near pillar 12"
                  />
                </Field>
                <ContactField />
                <p className="muted text-sm">
                  Demo checkout. Use a sample number. No payment will be taken.
                </p>
                <Button type="submit">Order for instant delivery · {money(total)}</Button>
              </form>
            </>
          )}
        </Modal>
      )}
    </div>
  )
}

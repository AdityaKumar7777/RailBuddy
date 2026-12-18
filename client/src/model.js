export const stations = [
  ['NDLS', 'New Delhi'],
  ['CNB', 'Kanpur Central'],
  ['LKO', 'Lucknow'],
  ['AGC', 'Agra Cantt'],
  ['PRYJ', 'Prayagraj'],
  ['BPL', 'Bhopal'],
  ['JP', 'Jaipur'],
  ['DDU', 'Pt. Deen Dayal'],
  ['BSB', 'Varanasi'],
  ['PNBE', 'Patna'],
  ['HWH', 'Howrah'],
  ['CSMT', 'Mumbai CSMT'],
].map(([code, name]) => ({ code, name }))

export const station = (code) => stations.find((s) => s.code === code)
export const two = (n) => String(n).padStart(2, '0')
export const time = (minutes) => two(Math.floor(minutes / 60) % 24) + ':' + two(minutes % 60)
export const mins = (value) => Number(value.split(':')[0]) * 60 + Number(value.split(':')[1])
export const duration = (minutes) =>
  (minutes >= 60 ? Math.floor(minutes / 60) + 'h ' : '') + (minutes % 60) + 'm'
export function countdown(seconds) {
  const rest = Math.max(0, Math.ceil(seconds))
  return [Math.floor(rest / 3600), Math.floor(rest / 60) % 60, rest % 60].map(two).join(':')
}

export const simulatedTrain = '12002'
const walkTime = (arrival, departure) => Math.abs(arrival - departure) + 2
export const batches = [
  {
    id: 104,
    count: 45,
    train: simulatedTrain,
    location: 'New Delhi',
    remaining: 295,
    travel: 145,
    delay: 35,
    age: 2,
    pf: 1,
  },
  {
    id: 105,
    count: 68,
    train: '12951',
    location: 'Bhopal',
    remaining: 276,
    travel: 163,
    delay: 87,
    age: 19,
    pf: 3,
  },
  {
    id: 106,
    count: 32,
    train: '12004',
    location: 'Kanpur Central',
    remaining: 428,
    travel: 220,
    delay: 0,
    age: 1,
    pf: 5,
  },
  {
    id: 107,
    count: 51,
    train: '12626',
    location: 'Agra Cantt',
    remaining: 363,
    travel: 285,
    delay: 10,
    age: 4,
    pf: 4,
  },
  {
    id: 108,
    count: 29,
    train: '12301',
    location: 'Prayagraj',
    remaining: 314,
    travel: 172,
    delay: 0,
    age: 3,
    pf: 2,
  },
]
export const batchId = (batch) => 'AMZ-PRIME-' + batch.id
export function batchState(batch, ops, now) {
  const transfer = ops.log.find((t) => t.id === batch.id)
  const sim = batch.train === simulatedTrain && ops.simulated
  const delay = transfer ? 0 : batch.delay + (sim ? 180 : 0)
  const age = transfer
    ? Math.floor((now - transfer.at) / 60000)
    : (sim ? 22 : batch.age) + Math.floor((now - (sim ? ops.simulated : ops.start)) / 60000)
  const due = ops.start + batch.remaining * 60000
  const eta = transfer ? transfer.eta : ops.start + (batch.travel + delay) * 60000
  const slack = (due - eta) / 60000 - (age > 15 ? 10 : 0)
  const expired = due < now && !transfer
  const status = expired
    ? 'SLA breach'
    : transfer
      ? 'Rerouted · On time'
      : slack < 0
        ? 'SLA breach'
        : slack < 20
          ? 'At risk'
          : 'On time'
  return {
    ...batch,
    delay,
    train: transfer?.train ?? batch.train,
    age,
    transfer,
    due,
    eta,
    status,
    risk: !transfer && (expired || slack < 20),
  }
}

const rescues = [
  ['12952', 'Rajdhani Express', 4, 106],
  ['12230', 'Lucknow Mail', 6, 126],
  ['22416', 'Superfast Express', 2, 144],
]
export function rescueOptions(batch, now) {
  return rescues
    .map(([train, name, pf, travel]) => {
      const walk = walkTime(batch.pf, pf) + (batch.age > 15 ? 5 : 0)
      const departure = now + (walk + 15) * 60000
      return { train, name, pf, walk, departure, eta: departure + travel * 60000 }
    })
    .filter((option) => option.eta < batch.due)
}

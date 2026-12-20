// Keep recent reports for this browser tab, separated by train and origin date.
const runs = new Map()

export function collectDelays(train, stops, report) {
  const key = train + '/' + report.date
  const samples = {...runs.get(key)}
  if (!report.observed || report.status === 'CANCELLED') return {}
  const base = Date.parse(report.date+'T00:00:00+05:30')
  for (const [index, stop] of stops.entries()) {
    const info = report.stops.find(item => item.code === stop.code)
    if (!['reported','predicted','estimated'].includes(info?.basis)) continue
    const planned = index === 0 ? stop.dep : stop.arr
    const actual = Date.parse(index === 0 ? info.etd : info.eta)
    const delay = index > 0 && Number.isFinite(info.delay) ? info.delay :
      Number.isFinite(planned) ? Math.round((actual-base)/60000)-planned : NaN
    if (!Number.isFinite(delay)) continue
    const entries = {...samples[index], [report.observed]: delay}
    samples[index] = Object.fromEntries(Object.entries(entries).sort(([a],[b])=>a-b).slice(-12))
  }
  runs.set(key,samples)
  if (runs.size > 10) runs.delete(runs.keys().next().value)
  return samples
}

export function delayText(values) {
  if (!values.length) return '—'
  const minutes = Math.round(values.reduce((sum,n)=>sum+n,0)/values.length)
  return minutes === 0 ? 'On time' : Math.abs(minutes)+'m '+(minutes>0?'late':'early')
}

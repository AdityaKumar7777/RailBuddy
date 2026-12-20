import { Railway } from '../src/provider'
import { FileStore } from '../src/local'
import { Problem } from '../src/types'
import { existsSync } from 'node:fs'
if (existsSync('.env')) process.loadEnvFile('.env')
const api = new Railway(new FileStore('.railbuddy-data'), async () => process.env.RAILCORE_KEY || process.env.RAIL_API_KEY || '')
const [
  kind = 'schedule',
  train = '12565',
  from = 'DBG',
  to = 'NDLS',
  date = new Date().toISOString().slice(0, 10),
  cls = '3A',
] = process.argv.slice(2)
try {
  const value = await api.lookup(kind, { train, from, to, date, class: cls })
  if (kind === 'status' && value.observed === null)
    throw new Problem(
      502,
      'No usable observation timestamp. Keep confidence low and verify the payload.',
    )
  if (Array.isArray(value) && !value.length)
    throw new Problem(502, 'No data for this route. Check your train, date and quota.')
  console.log(
    'Provider response received for',
    kind,
    Array.isArray(value) ? value.length + ' rows. Sample below.' : '',
  )
  console.log(JSON.stringify(Array.isArray(value) ? value.slice(0, 3) : value).slice(0, 750))
} catch (e) {
  console.error(e instanceof Problem ? e.message : 'Invalid request or unexpected data. See README.md.')
  process.exitCode = 1
}

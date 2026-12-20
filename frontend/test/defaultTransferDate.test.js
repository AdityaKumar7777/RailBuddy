import test from 'node:test'
import assert from 'node:assert/strict'
import { defaultTransferDate } from '../src/features/trains/defaultTransferDate.js'

const stops = [{dep:1050},{arr:1795},{arr:2280}]
const at = time => Date.parse('2026-12-20T'+time+':00+05:30')
test('15274 before 17:30 IST selects Dec 19 start and Dec 20 Gonda transfer',()=>{
  assert.equal(defaultTransferDate(stops,0,at('12:23')),'2026-12-19')
  assert.equal(defaultTransferDate(stops,1,at('12:23')),'2026-12-20')
})
test('at departure, select the new overnight run',()=>{
  assert.equal(defaultTransferDate(stops,1,at('17:30')),'2026-12-21')
})
test('completed daytime service stays on today',()=>{
  assert.equal(defaultTransferDate([{dep:900},{arr:1140}],0,at('12:23')),'2026-12-20')
})
test('IST year rollover preserves origin and transfer dates',()=>{
  assert.equal(defaultTransferDate(stops,0,Date.parse('2026-12-31T19:00:00Z')),'2026-12-31')
})

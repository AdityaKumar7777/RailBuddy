import test from 'node:test'
import assert from 'node:assert/strict'
import { olderTimes, readTimes, connection, compareStay } from '../src/features/trains/liveTiming.js'

const trip = {date:'2026-12-21',from:'GD',to:'GKP'}
const now = Date.parse('2026-12-21T11:49:00+05:30')
const report = {observed:now,stops:[
  {code:'GD',basis:'predicted',eta:'2026-12-21T13:27:00+05:30'},
  {code:'GKP',basis:'estimated',eta:'2026-12-21T17:30:00+05:30'}]}
const inbound = readTimes(report,trip,now)
const row = live=>connection({dep:398,gap:43,arr:557},355,{time:inbound.eta,allowance:18},709,live,false)
test('Gonda predicted arrival makes the 06:38 connection impossible',()=>{
  assert.equal(inbound.eta,807)
  assert.equal(row({dep:398}).past,true)
  assert.equal(row({}).dep,null)
  assert.equal(row({}).arr,null)
  assert.equal(row({}).spare,null)
  assert.equal(row({dep:824}).spare,-1)
  assert.equal(row({dep:825,arr:985}).spare,0)
})
test('uses each destination ETA and rejects departed services',()=>{
  assert.match(compareStay(row({dep:825,arr:985}),600,inbound),/Switching saves an estimated 65 min/)
  assert.match(compareStay(row({dep:825,arr:1100}),600,inbound),/Staying saves/)
  assert.match(compareStay(row({dep:825,arr:985,departed:true}),600,inbound),/unavailable/)
  assert.match(compareStay(row({dep:825,arr:985,cancelled:true}),600,inbound),/unavailable/)
})
test('stale or missing reports cannot promise savings',()=>{
  assert.deepEqual(readTimes(report,trip,now+900000),{})
  assert.match(compareStay(row({dep:825}),600,inbound),/incomplete/)
})
test('IST date rollover survives conversion',()=>{
  const overnight = structuredClone(report)
  overnight.stops[1].eta='2026-12-22T00:15:00+05:30'
  assert.equal(readTimes(overnight,trip,now).arr,1455)
})
test('13:31 at GD requires 13:49 or later and no timetable fallback',()=>{
  const make = (time,dep)=>connection({dep:453,arr:595,gap:98},355,{time,allowance:18},709,{dep},false)
  assert.equal(make(811,828).spare,-1)
  assert.equal(make(811,829).spare,0)
  assert.equal(make(null,829).spare,null)
  assert.equal(make(811,null).spare,null)
  assert.equal(make(811,829).arr,null)
})
test('older reports retain station estimates for display only',()=>{
  const trip = {date:'2026-12-20',from:'GBQ',to:'SFK'}
  const data = {observed:now,stops:[
    {code:'GBQ',basis:'predicted',etd:'2026-12-20T18:00:00+05:30'},
    {code:'SFK',basis:'estimated',eta:'2026-12-20T20:00:00+05:30'}]}
  assert.equal(olderTimes(data,trip,now+899999),null)
  assert.deepEqual(olderTimes(data,trip,now+900000),{dep:1080,arr:1200,age:15})
  assert.deepEqual(readTimes(data,trip,now+900000),{})
  assert.equal(olderTimes({...data,status:'CANCELLED'},trip,now+900000),null)
  delete data.stops[1].eta
  assert.equal(olderTimes(data,trip,now+900000).arr,null)
})

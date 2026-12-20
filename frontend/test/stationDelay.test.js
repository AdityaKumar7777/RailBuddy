import test from 'node:test'
import assert from 'node:assert/strict'
import {collectDelays,delayText} from '../src/features/trains/stationDelay.js'
const stops=[{code:'ANVT',dep:1050},{code:'SBB',arr:1064}]
const report=(observed,delay)=>({observed,date:'2026-12-19',stops:[
  {code:'ANVT',basis:'reported',etd:'2026-12-19T23:02:00+05:30'},
  {code:'SBB',basis:'predicted',delay}]})
test('first report, origin departure, duplicate refresh and average',()=>{
  const read=(at,n)=>collectDelays('15274',stops,report(at,n))
  assert.equal(delayText(Object.values(read(1,344)[0])),'332m late')
  assert.equal(delayText(Object.values(read(1,344)[1])),'344m late')
  assert.equal(delayText(Object.values(read(2,350)[1])),'347m late')
  assert.equal(delayText(Object.values(collectDelays('11111',stops,report(3,0))[1])),'On time')
})
test('unavailable, cancelled and early reports',()=>{
  assert.equal(delayText([]),'—')
  assert.equal(delayText([-5]),'5m early')
  assert.deepEqual(collectDelays('15274',stops,{...report(4,1),status:'CANCELLED'}),{})
})

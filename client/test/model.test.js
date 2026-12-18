import test from 'node:test'
import assert from 'node:assert/strict'
import { batchState, batches, rescueOptions, countdown } from '../src/model.js'

import { example, conditionsFor, checkConnection } from '../src/features/trains/connection.js'
test('Delay changes train recommendations and flags its Prime batch', () => {
  const now = Date.now()
  const ops = { start: now, log: [], simulated: 0 }
  assert.equal(batchState(batches[0], ops, now).status, 'On time')
  assert.equal(batchState(batches[1], ops, now).status, 'At risk')
  ops.simulated = now
  const batch = batchState(batches[0], ops, now)
  assert.equal(batch.status, 'SLA breach')
  const trip = example('12002')
  const late = checkConnection(trip, conditionsFor(trip, true))
  assert.equal(batch.delay, late.delay)
  assert.equal(late.status, 'High risk')
  assert.notEqual(late.best.id, checkConnection(trip, conditionsFor(trip)).best.id)
  const alternatives = rescueOptions(batch, now)
  assert.ok(alternatives.length > 1)
  assert.ok(alternatives.every((t) => t.eta < batch.due && t.departure - now >= t.walk * 60000))
  ops.log.push({ ...alternatives[0], id: batch.id, at: now })
  const moved = batchState(batches[0], ops, now)
  assert.equal(moved.train, alternatives[0].train)
  assert.equal(moved.risk, false)
  assert.equal(moved.status, 'Rerouted · On time')
  assert.equal(countdown(-1), '00:00:00')
  assert.equal(countdown(3670), '01:01:10')
})

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { EventBridgeClient } from '@aws-sdk/client-eventbridge'
import { SNSClient } from '@aws-sdk/client-sns'
import { DynamoStore, api, schedule, evaluate, deliver } from '../src/cloud'
import type { Trip } from '../src/types'

test('Cloud contract with in-memory SDK doubles: Cognito → schedule → bus → decision → stream → one private SNS publish', async (t) => {
  let current: Trip | undefined
  let claimed = false
  const messages: string[] = [],
    events: any[] = []
  t.mock.method(DynamoStore.prototype, 'get', async (pk: string, sk: string) =>
    current?.pk === pk && current.sk === sk ? current : undefined,
  )
  t.mock.method(DynamoStore.prototype, 'list', async () => [])
  t.mock.method(DynamoStore.prototype, 'commit', async (j: Trip) => {
    current = j
    return true
  })
  t.mock.method(DynamoStore.prototype, 'due', async () => [current])
  t.mock.method(DynamoStore.prototype, 'claim', async () => {
    if (claimed) return false
    claimed = true
    return true
  })
  t.mock.method(EventBridgeClient.prototype, 'send', async (cmd: any) => {
    events.push(...cmd.input.Entries)
    return { FailedEntryCount: 0 }
  })
  t.mock.method(SNSClient.prototype, 'send', async (cmd: any) => {
    messages.push(cmd.input.Message)
    return {}
  })
  const r = await api({
    requestContext: {
      authorizer: { jwt: { claims: { token_use: 'access', sub: 'test-account' } } },
      http: { method: 'POST' },
    },
    rawPath: '/api/v1/journeys',
    body: JSON.stringify({
      mode: 'demo',
      incoming: '11072',
      final: '12004',
      to: 'AGC',
      date: '2026-12-18',
      replay: true,
    }),
  })
  assert.equal(r.statusCode, 200)
  assert.ok(current)
  current.due = Date.now() - 1000
  await schedule()
  assert.equal(events[0].DetailType, 'JourneyDue')
  await evaluate({ detail: JSON.parse(events[0].Detail) })
  await evaluate({ detail: JSON.parse(events[0].Detail) })
  assert.equal(current.version, 2)
  assert.ok(current.latest)
  const stream = {
    Records: [
      {
        dynamodb: {
          NewImage: {
            pk: { S: current.pk },
            sk: { S: current.sk },
            latest: { M: { id: { S: current.latest.id } } },
          },
        },
      },
    ],
  }
  process.env.DEMO_SUB = 'different'
  await deliver(stream)
  assert.equal(messages.length, 0)
  process.env.DEMO_SUB = 'test-account'
  await deliver(stream)
  await deliver(stream)
  assert.equal(messages.length, 1)
  assert.match(messages[0], /Uncertain/)
  delete process.env.DEMO_SUB
})

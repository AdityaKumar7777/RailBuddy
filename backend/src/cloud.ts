import { DynamoDBClient } from '@aws-sdk/client-dynamodb'
import {
  DynamoDBDocumentClient,
  PutCommand, UpdateCommand,
  QueryCommand,
  GetCommand,
  DeleteCommand,
} from '@aws-sdk/lib-dynamodb'
import { EventBridgeClient, PutEventsCommand } from '@aws-sdk/client-eventbridge'
import { SNSClient, PublishCommand } from '@aws-sdk/client-sns'
import { SecretsManagerClient, GetSecretValueCommand } from '@aws-sdk/client-secrets-manager'
import type { Trip, Store } from './types'
import { Service, response } from './service'
import { Railway } from './provider'

const db = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
  marshallOptions: { removeUndefinedValues: true },
})
const TableName = process.env.TABLE!
async function conditional(input: ConstructorParameters<typeof PutCommand>[0]) {
  try {
    await db.send(new PutCommand(input))
    return true
  } catch (e) {
    if ((e as Error).name === 'ConditionalCheckFailedException') return false
    throw e
  }
}
export class DynamoStore implements Store {
  async get(pk: string, sk: string) {
    return (await db.send(new GetCommand({ TableName, Key: { pk, sk }, ConsistentRead: true }))).Item
  }
  async commit(j: Trip) {
    return conditional({
      TableName,
      Item: j,
      ConditionExpression: j.version === 1 ? 'attribute_not_exists(pk)' : '#v=:before',
      ...(j.version === 1
        ? {}
        : {
            ExpressionAttributeNames: { '#v': 'version' },
            ExpressionAttributeValues: { ':before': j.version - 1 },
          }),
    })
  }
  async list(pk: string) {
    const r = await db.send(
      new QueryCommand({
        TableName,
        KeyConditionExpression: 'pk=:p',
        ExpressionAttributeValues: { ':p': pk },
        ConsistentRead: true,
      }),
    )
    return r.Items as Trip[]
  }
  async due(now: number) {
    const r = await db.send(
      new QueryCommand({
        TableName,
        IndexName: 'Due',
        KeyConditionExpression: '#q=:q AND #due<=:now',
        ExpressionAttributeNames: { '#q': 'queue', '#due': 'due' },
        ExpressionAttributeValues: { ':q': 'ACTIVE', ':now': now },
        Limit: 100,
      }),
    )
    return r.Items as Trip[]
  }
  async claim(key: string, seconds: number) {
    const now = Math.floor(Date.now() / 1000)
    return conditional({
      TableName,
      Item: { pk: 'LOCK', sk: key, ttl: now + seconds },
      ConditionExpression: 'attribute_not_exists(pk) OR #t<=:now',
      ExpressionAttributeNames: { '#t': 'ttl' },
      ExpressionAttributeValues: { ':now': now },
    })
  }
  async cache(key: string, value: any, ttl: number) {
    const Item =
      key === 'incident'
        ? { pk: 'OPS', sk: '12002', ...value, ttl }
        : { pk: 'CACHE', sk: key, value, ttl }
    await db.send(new PutCommand({ TableName, Item }))
  }
}
const store = new DynamoStore()
const events = new EventBridgeClient({}),
  sns = new SNSClient({}),
  secrets = new SecretsManagerClient({})
let cachedKey = '',
  until = 0
async function secret() {
  if (!process.env.KEY_ARN) return ''
  if (Date.now() < until) return cachedKey
  const r = await secrets.send(new GetSecretValueCommand({ SecretId: process.env.KEY_ARN }))
  cachedKey = r.SecretString?.trim() || ''
  until = Date.now() + 300000
  return cachedKey
}
import { personalTopic, verifiedEmail } from './passengers'
import { Problem } from './types'

// Count only uncached provider attempts, including background evaluations.
export async function reserve(sub: string) {
  const now = Math.floor(Date.now()/1000)
  const day = Math.floor((now + 19800)/86400)
  try {
    await db.send(new UpdateCommand({
      TableName, Key: { pk: 'USAGE#' + sub, sk: String(day) },
      UpdateExpression: 'SET #ttl = :ttl ADD #count :one',
      ConditionExpression: 'attribute_not_exists(#count) OR #count < :limit',
      ExpressionAttributeNames: {'#count':'attempts','#ttl':'ttl'},
      ExpressionAttributeValues: {':ttl':now+172800, ':one':1, ':limit':30},
    }))
  } catch(e) {
    if ((e as Error).name === 'ConditionalCheckFailedException')
      throw new Problem(429, 'Daily passenger limit reached. Cached results remain available. Retry after midnight IST.')
    throw e
  }
}
function serviceFor(sub: string) {
  return new Service(store, new Railway(store, secret, async (url, init) => {
    await reserve(sub)
    return fetch(url, init)
  }))
}
export async function api(event: any) {
  if (event.requestContext?.http?.method === 'OPTIONS') return { statusCode: 204, body: '' }
  const claims = event.requestContext?.authorizer?.jwt?.claims
  const headers = { 'content-type': 'application/json', 'cache-control': 'no-store' }
  if (!claims?.sub || claims.token_use !== 'access')
    return { statusCode: 401, headers, body: '{"error":"Access token required."}' }
  const groups = String(claims['cognito:groups'] || '').split(/[\[\], "]+/)
  const admin = groups.includes('Admin')
  const sub = claims.sub
  let email = ''
  const verify = async () => { email = await verifiedEmail(sub) }
  let mail = ''
  const enroll = async () => {
    if (!email) await verify()
    try {
      const topic = await personalTopic(sns, sub, email, true)
      mail = topic.startsWith('arn:') ? 'confirmed' : topic
    } catch { mail = 'blocked' }
  }
  const result = await response(
      serviceFor(sub),
      { admin, sub, verify, enroll },
      event.requestContext.http.method,
      event.rawPath,
      event.body || '',
      event.queryStringParameters,
    )
  if (mail && result.statusCode === 200) {
    result.body = JSON.stringify({...JSON.parse(result.body), emailDelivery:mail})
  }
  return { headers, ...result }
}
export async function schedule() {
  const due = await store.due(Date.now())
  for (let i = 0; i < due.length; i += 10) {
    const r = await events.send(
      new PutEventsCommand({
        Entries: due.slice(i, i + 10).map(({ pk, sk, version }) => ({
          Source: 'railbuddy.monitor',
          DetailType: 'JourneyDue',
          EventBusName: process.env.BUS,
          Detail: JSON.stringify({ pk, sk, version }),
        })),
      }),
    )
    if (r.FailedEntryCount) throw Error('Reschedule pending checks')
  }
  console.log(JSON.stringify({ dispatched: due.length }))
}
export async function evaluate(event: any) {
  const { pk, sk, version } = event.detail
  try {
    const result = await serviceFor(String(pk).slice(5)).tick(pk, sk, version)
    if (result && 'result' in result)
      console.log(
        JSON.stringify({
          version: result.version,
          risk: result.result.status,
          source: result.result.source,
        }),
      )
  } catch (e) {
    if ((e as any).status !== 409) throw e
  }
}
// Recheck the owner and sole recipient immediately before publishing.
export async function deliver(event: any) {

  for (const record of event.Records) {
    const img = record.dynamodb?.NewImage
    const pk = img?.pk?.S,
      sk = img?.sk?.S,
      id = img?.latest?.M?.id?.S
    if (!id || !pk?.startsWith('USER#') || !sk?.startsWith('JOB#')) continue
    const j = (await store.get(pk, sk)) as Trip | undefined
    if (
      !j?.input.notify ||
      !j.latest ||
      j.stopped ||
      j.expires <= Date.now() ||
      j.latest?.id !== id ||
      Date.now() - j.latest.at > 300000
    )
      continue
    const sub = pk.slice(5)
    if (j.input.mode === 'demo' && sub !== process.env.DEMO_SUB) continue
    let topic = process.env.TOPIC
    if (j.input.mode === 'provider') {
      try {
        topic = await personalTopic(sns, sub, await verifiedEmail(sub), false)
      } catch(e) {
        if ((e as Problem).status === 403 || (e as Error).name === 'NotFoundException') continue
        throw e
      }
      if (!topic.startsWith('arn:')) continue
    }
    const key = 'sent:' + id
    if (!(await store.claim(key, 86400))) continue
    try {
      await sns.send(
        new PublishCommand({
          TopicArn: topic,
          Subject: 'RailBuddy transfer alert',
          Message: j.latest.text,
        }),
      )
      console.log(JSON.stringify({ published: true, id }))
    } catch {
      await db.send(new DeleteCommand({ TableName, Key: { pk: 'LOCK', sk: key } }))
      throw Error('SNS publish failed')
    }
  }
}

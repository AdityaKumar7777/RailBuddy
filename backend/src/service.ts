import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { schema, Problem, min, type Trip, type Store, type Result, number } from './types'
import { demo, providerPlan, stale, decide } from './decision'
import { Railway } from './provider'
import { inbound, planned, stops } from './engine/connection.js'
export type Actor = { sub: string; admin: boolean; provider?: boolean; verify?: () => Promise<void>; enroll?: () => Promise<void> }
export class Service {
  constructor(
    public db: Store,
    public rail: Railway,
    public interval = 60000,
    public now = () => Date.now(),
  ) {}
  async save(j: Trip) {
    if (!(await this.db.commit(j))) throw new Problem(409, 'Update conflict. Reload your journey.')
    return j
  }
  async refresh(old: Trip, manual = false) {
    const now = this.now()
    if (old.stopped || old.expires <= now) return old
    const j: Trip = { ...old, version: old.version + 1, due: now + this.interval }
    if (j.input.mode === 'demo') {
      if (j.input.replay && (manual || (old.due ?? Infinity) <= now)) j.step = Math.min(4, j.step + 1)
      const incident = await this.db.get('OPS', '12002')
      j.result = demo(j.input, j.step, j.input.replay ? 0 : now - j.created, incident?.until > now)
      if (j.input.replay && j.step >= 4) {
        delete j.due
        delete j.queue
      }
    } else {
      try {
        j.result = await providerPlan(j.input, this.rail, now, old.result)
      } catch {
        j.result = stale(old.result, now)
      }
      j.due = now + min
    }
    decide(j, old, now)
    return this.save(j)
  }
  async tick(pk: string, sk: string, version: number) {
    const j: Trip | undefined = await this.db.get(pk, sk)
    if (j && j.version === version && j.due && j.due <= this.now() && !j.stopped) {
      if (j.expires <= this.now()) return this.stop(j)
      return this.refresh(j)
    }
  }
  stop(j: Trip) {
    return this.save({
      ...j,
      version: j.version + 1,
      stopped: true,
      due: undefined,
      queue: undefined,
      latest: undefined,
    })
  }
  async handle(
    actor: Actor,
    method: string,
    path: string,
    body: any = {},
    query: Record<string, string> = {},
  ) {
    const now = this.now(),
      pk = 'USER#' + actor.sub
    const [group, id, action, ...tail] = path.replace(/^\/api\/v1\//, '').split('/')
    if (tail.length) throw new Problem(404, 'Route not found.')
    if (method === 'GET' && group === 'catalog') return { source: 'SIMULATED', inbound, planned, stops }
    if (group === 'rail' || (group === 'journeys' && body?.mode === 'provider')) {
      if (actor.provider === false) throw new Problem(403, 'Verify your passenger email before searching.')
      await actor.verify?.()
    }
    if (group === 'rail' && method === 'GET' && id)
      return { source: 'PROVIDER', data: await this.rail.lookup(id, query) }
    if (group === 'admin') {
      if (!actor.admin) throw new Problem(403, 'Admin access required.')
      if (method === 'POST' && id === 'incident') {
        const { on } = z.object({ on: z.boolean() }).parse(body)
        await this.db.cache(
          'incident',
          { until: on ? now + 60 * min : 0 },
          Math.floor(now / 1000) + 3600,
        )
        return { train: '12002', active: on }
      }
      if (method === 'GET' && id === 'dashboard')
        return {
          train: '12002',
          impactedBatch: 'AMZ-PRIME-104',
          active: (await this.db.get('OPS', '12002'))?.until > now,
        }
    }
    if (group !== 'journeys') throw new Problem(404, 'Route not found.')
    if (!id) {
      if (method === 'GET') return (await this.db.list(pk)).filter((t) => !t.stopped && t.expires > now)
      if (method === 'POST') {
        const input = schema.parse(body)
        if (
          input.mode === 'demo' &&
          input.replay &&
          (input.incoming !== '11072' || input.final !== '12004' || input.to !== 'AGC')
        )
          throw new Problem(422, 'Replay requires 11072, 12004 and AGC.')
        const existing = (await this.db.list(pk)).filter((t) => !t.stopped && t.expires > now)
        if (existing.length >= 6) throw new Problem(409, 'Stop an old watch before creating another.')
        const result: Result =
          input.mode === 'demo'
            ? demo(input, 0, 0, (await this.db.get('OPS', '12002'))?.until > now)
            : await providerPlan(input, this.rail, now)
        const expires =
          input.mode === 'demo'
            ? now + 4 * 3600000
            : Math.min(now + 24 * 3600000, (result.scheduled ?? now) + 2 * 3600000)
        if (
          input.mode === 'provider' &&
          (expires <= now || (result.scheduled ?? 0) > now + 22 * 3600000)
        )
          throw new Problem(
            422,
            'Monitor a transfer within the next 22 hours or up to two hours after departure.',
          )
        const uid = randomUUID()
        const j: Trip = {
          pk,
          sk: 'JOB#' + uid,
          id: uid,
          version: 1,
          input,
          created: now,
          expires,
          due: now + (input.mode === 'provider' ? min : this.interval),
          queue: 'ACTIVE',
          ttl: Math.ceil(expires / 1000) + 86400,
          step: 0,
          result,
          alerts: [],
        }
        if (input.mode === 'provider' && input.notify) await actor.enroll?.()
        decide(j, undefined, now)
        return this.save(j)
      }
    }
    if (!id || !z.uuid().safeParse(id).success) throw new Problem(404, 'Journey not found.')
    const j: Trip = await this.db.get(pk, 'JOB#' + id)
    if (!j || j.stopped || j.expires <= now) throw new Problem(404, 'Journey not found or expired.')
    if (method === 'GET') {
      if (!action) return j
      if (action === 'alerts') return j.alerts
      if (action === 'risk') return j.result
      if (action === 'alternatives') return j.result.options
    }
    if (method === 'DELETE' && !action) {
      await this.stop(j)
      return { stopped: true }
    }
    if (
      method === 'POST' &&
      action === 'next' &&
      j.input.mode === 'demo' &&
      j.input.replay &&
      j.step < 4
    )
      return this.refresh(j, true)
    if (method === 'PUT') {
      const updated = { ...j, version: j.version + 1, latest: undefined }
      if (action === 'alerts') {
        updated.input = { ...j.input, notify: z.boolean().parse(body?.enabled) }
        if (updated.input.mode === 'provider' && updated.input.notify) await actor.enroll?.()
        if (updated.input.notify && !j.input.notify) decide(updated, undefined, now)
        return this.save(updated)
      }
      if (action === 'backup') {
        const pick = number.nullable().parse(body?.train)
        if (pick && !j.result.options.some((o) => o.id === pick))
          throw new Problem(422, 'This train is not in the current alternatives.')
        updated.pick = pick ?? undefined
        return this.save(updated)
      }
    }
    throw new Problem(404, 'Unknown operation.')
  }
}
export async function response(
  s: Service,
  user: Actor,
  method: string,
  path: string,
  raw: string,
  params?: Record<string, string>,
) {
  try {
    if (raw.length > 8192) throw new Problem(413, 'Body too large.')
    const data = await s.handle(user, method, path, raw ? JSON.parse(raw) : {}, params)
    return {
      statusCode: 200,
      body: JSON.stringify(data, (k, v) => (['pk', 'sk', 'queue', 'ttl'].includes(k) ? undefined : v)),
    }
  } catch (e) {
    const error =
      e instanceof Problem
        ? e
        : e instanceof SyntaxError || e instanceof z.ZodError
          ? new Problem(400, 'Check required fields, dates and train numbers.')
          : new Problem(500, 'Request failed. Check the server configuration.')
    return { statusCode: error.status, body: JSON.stringify({ error: error.message }) }
  }
}

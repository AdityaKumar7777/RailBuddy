import { z } from 'zod'
import { validDate } from './engine/connection.js'

export class Problem extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}
export const code = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{2,5}$/)
export const number = z
  .string()
  .regex(/^\d{5}$/)
  .refine((v) => v !== '00000')
export const date = z.string().refine(validDate)
const common = {
  incoming: number,
  final: number,
  to: code,
  date,
  profile: z.enum(['Standard', 'With luggage', 'Slower pace', 'Step-free']).default('Standard'),
  priority: z
    .enum(['Earliest arrival', 'Lowest fare', 'Shortest walk', 'Most time to change'])
    .default('Earliest arrival'),
  notify: z.boolean().default(true),
}
export const schema = z
  .discriminatedUnion('mode', [
    z.object({ ...common, mode: z.literal('demo'), replay: z.boolean().default(false) }).strict(),
    z
      .object({
        ...common,
        mode: z.literal('provider'),
        origin: code,
        from: code,
        firstRun: date,
        secondRun: date,
        walkMinutes: z.number().int().min(2).max(120),
      })
      .strict(),
  ])
  .refine(
    (v) => v.incoming !== v.final && (v.mode === 'demo' || new Set([v.origin, v.from, v.to]).size === 3),
  )
export type Input = z.infer<typeof schema>
export type Live = Extract<Input, { mode: 'provider' }>
export type Choice = {
  id: string
  name: string
  dep: number
  arr: number
  pf: string
  spare: number
  fare: number | null
  seat: string
  verified: boolean
}
export type Result = {
  incomingName?: string
  connectingName?: string
  status: string
  warn: boolean
  from: string
  to: string
  platform: string
  walk: number
  margin: number | null
  arrival: number | null
  late: number | null
  departure: number | null
  destinationArrival: number | null
  age: number | null
  reason: string
  options: Choice[]
  source: string
  step?: number
  secondObservedAt?: number
  observedAt?: number
  delay?: number
  scheduled?: number
  scheduledArrival?: number
  scheduledDestination?: number
}
export type Notice = { id: string; at: number; text: string }
export type Trip = {
  pk: string
  sk: string
  id: string
  version: number
  input: Input
  created: number
  expires: number
  due?: number
  queue?: string
  stopped?: boolean
  ttl: number
  result: Result
  alerts: Notice[]
  pick?: string
  pending?: number
  latest?: Notice
  step: number
}
export interface Store {
  get(pk: string, sk: string): Promise<any>
  list(pk: string): Promise<Trip[]>
  commit(j: Trip): Promise<boolean>
  due(now: number): Promise<Trip[]>
  cache(key: string, value: any, ttl: number): Promise<void>
  claim(key: string, seconds: number): Promise<boolean>
}
export const min = 60000
export const fmt = (n: number) => new Date(n + 330 * min).toISOString().slice(11, 16)
export const midnight = (d: string) => Date.parse(d + 'T00:00:00+05:30')
export const plusDay = (d: string, offset: number) =>
  new Date(Date.parse(d) + 86400000 * offset).toISOString().slice(0, 10)

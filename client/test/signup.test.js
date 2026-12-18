import { test } from 'node:test'
import assert from 'node:assert/strict'
import { accounts, matchesAccount, permittedPage } from '../src/features/login/accounts.js'
import { registerPassenger, findPassenger, validateSignup } from '../src/features/login/passengers.js'

const valid = {
  name: '  Sample Passenger ',
  email: 'person@example.test',
  password: 'sample-password',
  confirm: 'sample-password',
}

test('Visitors can open sign-up and signed-in users stay in their own portal', () => {
  assert.equal(permittedPage(null, 'signup'), 'signup')
  assert.equal(permittedPage('passenger', 'signup'), 'trains')
  assert.equal(permittedPage('admin', 'signup'), 'admin')
})
test('Reject invalid entries and prevent registering either demo email', () => {
  assert.equal(validateSignup(valid), '')
  for (const invalid of [
    { name: '   ' },
    { email: 'missing-domain' },
    { email: 'person@example' },
    { email: 'user..name@example.test' },
    { password: 'short', confirm: 'short' },
    { confirm: 'different' },
    { email: accounts.admin.email.toUpperCase() },
    { email: ' ' + accounts.passenger.email },
  ])
    assert.ok(validateSignup({ ...valid, ...invalid }))
})
function mockStorage(t) {
  const store = new Map()
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (key) => store.get(key) ?? null, setItem: (key, val) => store.set(key, val) },
  })
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous)
    else delete globalThis.localStorage
  })
  return store
}
test('Save separate profiles, handle duplicates and accept only matching passenger details', async (t) => {
  const store = mockStorage(t)
  const user = await registerPassenger(valid)
  const sameAddress = ' ' + valid.email.toUpperCase()
  assert.equal(user.name, valid.name.trim())
  assert.equal(await findPassenger(valid.email, 'incorrect'), null)
  assert.equal(await findPassenger('absent@example.test', valid.password), null)
  assert.deepEqual(await findPassenger(sameAddress, valid.password), user)
  assert.equal(matchesAccount('admin', valid.email, valid.password), false)
  await assert.rejects(registerPassenger({ ...valid, email: sameAddress }), /already/)
  const second = await registerPassenger({ ...valid, email: 'second@example.test' })
  assert.notEqual(user.id, second.id)
  const records = [...store.values()]
  assert.ok(!records.join('').includes(valid.password))
  assert.notEqual(JSON.parse(records[0]).hash, JSON.parse(records[1]).hash)
})
test('If browser storage is blocked, sign-up does not appear to succeed', async (t) => {
  mockStorage(t)
  localStorage.setItem = () => {
    throw new Error('Quota exceeded')
  }
  await assert.rejects(registerPassenger(valid), /browser storage/)
  assert.equal(await findPassenger(valid.email, valid.password), null)
})

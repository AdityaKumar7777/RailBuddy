import { test } from 'node:test'
import assert from 'node:assert/strict'
import { accounts, matchesAccount, permittedPage } from '../src/features/login/accounts.js'

test('Signed-out visitors see login even on deep links', () => {
  for (const page of ['', 'admin', 'trains', 'lockers', 'essentials', 'videos']) {
    assert.equal(permittedPage(null, page), 'login')
  }
})
test('Each role has a distinct account and landing page', () => {
  for (const [role, user] of Object.entries(accounts)) {
    assert.equal(matchesAccount(role, user.email.toUpperCase() + ' ', user.password), true)
    assert.equal(matchesAccount(role, user.email, 'incorrect'), false)
    assert.equal(matchesAccount(role, user.email, ''), false)
    assert.equal(permittedPage(role, ''), user.home)
    const other = role === 'passenger' ? 'admin' : 'passenger'
    assert.equal(matchesAccount(other, user.email, user.password), false)
    assert.equal(permittedPage(role, accounts[other].home), user.home)
  }
})

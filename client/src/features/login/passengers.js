import { accounts } from './accounts.js'

// Browser-only passenger profiles for the demo. These checks cannot authorize server requests.
const normalize = (email) => email.trim().toLowerCase()
const profileKey = (email) => 'railbuddy-passenger-' + normalize(email)
const duplicate = 'That email already has an account. Sign in or use a different email.'
const unavailable = 'Local accounts need browser storage. Allow site data or try the passenger demo.'

export function validateSignup({ name, email, password, confirm }) {
  if (!name.trim()) return 'Enter your full name.'
  if (name.trim().length > 60) return 'Use a name with 60 characters or fewer.'
  const address = normalize(email)
  if (address.length > 254 || !/^[^\s@.]+(?:\.[^\s@.]+)*@[^\s@.]+(?:\.[^\s@.]+)+$/.test(address)) {
    return 'Enter a valid email address.'
  }
  if (Object.values(accounts).some((account) => account.email === address)) return duplicate
  if (password.trim().length < 8) return 'Use at least 8 characters for your test password.'
  if (password !== confirm) return 'The passwords don’t match. Check both fields.'
  return ''
}

async function verifier(password, salt) {
  if (!globalThis.crypto?.subtle) {
    throw new Error('To use a local account, open RailBuddy on HTTPS or localhost.')
  }
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, [
    'deriveBits',
  ])
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: new TextEncoder().encode(salt),
      iterations: 600000,
      hash: 'SHA-256',
    },
    key,
    256,
  )
  return btoa(String.fromCharCode(...new Uint8Array(bits)))
}

function readProfile(key) {
  try {
    return JSON.parse(localStorage.getItem(key))
  } catch {
    throw new Error(unavailable)
  }
}

export async function registerPassenger(fields) {
  const error = validateSignup(fields)
  if (error) throw new Error(error)
  const key = profileKey(fields.email)
  if (readProfile(key)) throw new Error(duplicate)
  if (!globalThis.crypto?.randomUUID) {
    throw new Error('To create a local account, open RailBuddy on HTTPS or localhost.')
  }
  const profile = { id: crypto.randomUUID(), name: fields.name.trim() }
  const salt = crypto.randomUUID()
  const hash = await verifier(fields.password, salt)
  if (readProfile(key)) throw new Error(duplicate)
  try {
    localStorage.setItem(key, JSON.stringify({ ...profile, salt, hash }))
  } catch {
    throw new Error(unavailable)
  }
  return profile
}

export async function findPassenger(email, password) {
  const saved = readProfile(profileKey(email))
  if (!saved?.hash || !saved.salt || !saved.id) return null
  const hash = await verifier(password, saved.salt)
  return hash === saved.hash ? { id: saved.id, name: saved.name } : null
}
